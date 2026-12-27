import { getCardDefinition } from "@aegis/shared";
import { describe, expect, it } from "vitest";
import { advance } from "../../engine/testkit/advance.js";
import { matchNameOrTrait } from "../../engine/effects/interpreter.js";
import { setupEngine, settle } from "../../engine/testkit/harness.js";
import { compiled } from "./BT20-043.js";
import "./index.js";
import "../BT1/BT1-036.js";
import "../BT16/BT16-036.js";

describe("BT20-043 Varodurumon", () => {
  it("suspends all opposing Digimon, grants +3000 DP, and offers an attack on play and digivolving", () => {
    for (const trigger of ["OnPlay", "WhenDigivolving"] as const) {
      expect(compiled.effects.find((effect) => effect.trigger === trigger)).toMatchObject({
        actions: [
          { kind: "Suspend", target: { count: "all" } },
          { kind: "ModifyDP", amount: 3000, duration: "forTheTurn" },
          { kind: "Attack", optional: true },
        ],
      });
    }
  });

  it("DNA digivolves this Digimon with another own Digimon, then offers the attack", () => {
    expect(compiled.effects.find((effect) => effect.trigger === "EndOfYourTurn")).toMatchObject({
      actions: [
        {
          kind: "DnaDigivolve",
          optional: true,
          materials: { filter: { controller: "mine", kind: ["Digimon"] }, count: 2, includeRef: "self" },
        },
        { kind: "Attack", optional: true, condition: { kind: "bindingExists", ref: "dnaDigivolvedByThisEffect" } },
      ],
    });
  });

  it("gates the ACCEL play reduction and inherited DP reduction", () => {
    expect(compiled.effects[0]).toMatchObject({
      trigger: "Static",
      actions: [
        {
          kind: "Replacement",
          actions: [{ kind: "Replacement", mode: "reduceCost", amount: 5, condition: { kind: "youHave" } }],
        },
      ],
    });
    expect(compiled.effects.find((effect) => effect.isInherited)).toMatchObject({
      trigger: "WhenAttacking",
      frequency: "OncePerTurn",
      actions: [{ kind: "ModifyDP", amount: -4000, duration: "forTheTurn" }],
    });
  });

  it("publishes Varodurumon's catalog identity and exact ACCEL evolution route", () => {
    expect(getCardDefinition("BT20-043")).toMatchObject({
      cardId: "BT20-043",
      nameEn: "Varodurumon",
      colors: ["Green", "Yellow"],
      kinds: ["Digimon"],
      level: 6,
      playCost: 12,
      dp: 12000,
      evoCosts: [
        { color: "Green", level: 5, memoryCost: 4 },
        { color: "Yellow", level: 5, memoryCost: 4 },
      ],
      forms: ["Mega"],
      attributes: ["Vaccine"],
      types: ["Holy Bird", "ACCEL"],
    });
    expect(compiled.digivolutionRequirement).toEqual([{ level: 5, traits: ["ACCEL"], cost: 3, isAlternate: true }]);
    const chaosmonName = { tokens: ["Chaosmon"], match: "name" as const };
    expect(matchNameOrTrait({ nameEn: "Chaosmon: Valdur Arm" }, chaosmonName)).toBe(true);
    expect(matchNameOrTrait({ nameEn: "Valdur Arm" }, chaosmonName)).toBe(false);
  });

  it("pays 7 with an ACCEL resident, suspends all opponents, and gives +3000 DP", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT20-041", dp: 6000, as: "accel" }],
          hand: [{ card: "BT20-043", as: "varodurumon" }],
        },
        1: {
          battleArea: [
            { card: "BT20-010", as: "first" },
            { card: "BT20-011", as: "second" },
          ],
        },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    s.state.memory = 10;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("varodurumon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("first").isSuspended && s.perm("second").isSuspended);
    expect(s.perm("accel").currentDP).toBe(9000);
    expect(s.state.memory).toBe(3);
  });

  it("plays for the full cost without an allied ACCEL Digimon", async () => {
    const s = setupEngine({ 0: { hand: [{ card: "BT20-043", as: "varodurumon" }] } });
    s.state.memory = 12;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("varodurumon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT20-043"));
    expect(s.state.memory).toBe(0);
  });

  it("suspends every opposing Digimon, buffs exactly one ally, and leaves the second ally unchanged", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-041", dp: 6000, as: "accel" },
            { card: "BT20-010", dp: 1000, as: "firstAlly" },
            { card: "BT20-011", dp: 2000, as: "secondAlly" },
          ],
          hand: [{ card: "BT20-043", as: "varodurumon" }],
        },
        1: {
          battleArea: [
            { card: "BT20-010", as: "opponentOne" },
            { card: "BT20-011", as: "opponentTwo" },
          ],
        },
      },
      { autoDeclineOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    preferred.push(s.perm("firstAlly").permanentId, s.perm("firstAlly").topCard.instanceId);
    s.state.memory = 10;
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("varodurumon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("opponentOne").isSuspended && s.perm("opponentTwo").isSuspended);
    expect(s.perm("firstAlly").currentDP).toBe(4000);
    expect(s.perm("secondAlly").currentDP).toBe(2000);
    expect(s.state.memory).toBe(3);
  });

  it("expires the public +3000 entry modifier at the end of its controller's turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT20-041", dp: 6000, as: "accel" }],
          hand: [{ card: "BT20-043", as: "varodurumon" }],
          deck: ["BT1-010", "BT1-010"],
        },
        1: { battleArea: [{ card: "BT20-010", as: "opponent" }], deck: ["BT1-010", "BT1-010"] },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 0;
    s.state.memory = 10;
    const ownTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("varodurumon").instanceId })).toEqual({
      ok: true,
    });
    await settle(() => s.perm("accel").currentDP === 9000 && s.state.pendingDecision === undefined);
    expect(s.state.memory).toBe(3);
    expect(s.perm("accel").currentDP).toBe(9000);
    advance(s.engine).endMainPhaseIfOpen(0);
    await ownTurn;

    s.state.turnSeat = 1;
    s.state.memory = -s.state.memory;
    const opponentTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(1);
    expect(s.perm("accel").currentDP).toBe(6000);
    advance(s.engine).endMainPhaseIfOpen(1);
    await opponentTurn;
  });

  it("reaches Varodurumon through a public ACCEL level-5 evolution with the exact alternate cost", async () => {
    const s = setupEngine({
      0: { battleArea: [{ card: "BT20-041", as: "accelBase" }], hand: [{ card: "BT20-043", as: "varodurumon" }] },
    });
    s.state.memory = 5;
    await s.ready();
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("accelBase").permanentId,
        instanceId: s.inst("varodurumon").instanceId,
        useAlternateCost: true,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("accelBase").topCard.cardId === "BT20-043");
    expect(s.perm("accelBase").stack.map((card) => card.cardId)).toEqual(["BT20-041"]);
    expect(s.state.memory).toBe(2);
  });

  it("publicly DNA digivolves at End of Your Turn, attacks, and applies inherited -4000 DP", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-043", as: "varodurumon" },
            { card: "BT20-036", as: "bancho" },
          ],
          hand: [{ card: "BT16-036", as: "chaosmon" }],
        },
        1: {
          battleArea: [{ card: "BT20-010", dp: 6000, suspended: true, as: "target" }],
          security: ["BT1-010", "BT1-010", "BT1-010", "BT1-010", "BT1-010"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds: preferred },
    );
    preferred.push(s.perm("target").permanentId);
    s.state.memory = 5;
    const ownTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await ownTurn;
    await settle(
      () =>
        s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT16-036") &&
        s.state.players[1]!.battleArea.length === 0,
    );
    expect(
      s.decisions
        .filter(
          ({ req }) =>
            (req.kind === "optional" || req.options?.purpose === "optionalTarget") && req.sourceCardId === "BT20-043",
        )
        .map(({ req }) => req.options?.effectTextPart),
    ).toEqual([
      "[End of Your Turn] This Digimon and any of your other Digimon may DNA digivolve into a Digimon card with [Chaosmon] in its name in the hand.",
      "Then, the DNA digivolved Digimon may attack.",
    ]);
    expect(s.state.players[0]!.battleArea).toHaveLength(1);
    expect(s.state.memory).toBe(-3);
  });

  it("publicly declines the optional End of Your Turn DNA evolution", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-043", as: "varodurumon" },
            { card: "BT20-036", as: "bancho" },
          ],
          hand: [{ card: "BT16-036", as: "chaosmon" }],
          deck: ["BT1-010", "BT1-010"],
        },
        1: { security: ["BT1-010", "BT1-010"], deck: ["BT1-010", "BT1-010"] },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    s.state.memory = 5;
    const ownTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await ownTurn;
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.cardId)).toEqual([
      "BT20-043",
      "BT20-036",
    ]);
    expect(s.state.players[0]!.hand.some((card) => card.cardId === "BT16-036")).toBe(true);
    expect(s.state.memory).toBe(-3);
  });

  it("applies inherited -4000 only once per turn and resets after the opponent's turn", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [{ card: "BT4-091", dp: 14000, under: ["BT20-043"], as: "host" }],
          hand: [{ card: "BT1-036", as: "garurumon" }, "BT1-010"],
          deck: ["BT1-010", "BT1-010"],
          security: ["BT1-010", "BT1-010", "BT1-010"],
        },
        1: {
          battleArea: [{ card: "BT20-010", dp: 9000, as: "target" }],
          deck: ["BT1-010", "BT1-010"],
          security: ["BT1-010", "BT1-010", "BT1-010", "BT1-010", "BT1-010"],
        },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 0;
    s.state.memory = 6;
    const ownTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    const memoryAfterPlay: Array<number | undefined> = [];
    for (const expectedSecurity of [4, 3] as const) {
      expect(
        s.engine.applyIntent(0, {
          type: "attack",
          attackerPermanentId: s.perm("host").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await settle(() => s.state.players[1]!.security.length === expectedSecurity);
      expect(s.perm("target").currentDP).toBe(5000);
      const playResult =
        expectedSecurity === 4
          ? s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("garurumon").instanceId })
          : ({ ok: true } as const);
      expect(playResult).toEqual({ ok: true });
      if (expectedSecurity === 4) {
        await settle(() => !s.perm("host").isSuspended && s.state.pendingDecision === undefined);
      }
      memoryAfterPlay.push(expectedSecurity === 4 ? s.state.memory : undefined);
    }
    expect(memoryAfterPlay).toEqual([0, undefined]);
    advance(s.engine).endMainPhaseIfOpen(0);
    await ownTurn;

    s.state.turnSeat = 1;
    s.state.memory = -s.state.memory;
    const opponentTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(1);
    expect(s.perm("target").currentDP).toBe(9000);
    advance(s.engine).endMainPhaseIfOpen(1);
    await opponentTurn;

    s.state.turnSeat = 0;
    s.state.memory = -s.state.memory;
    const nextOwnTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("host").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.security.length === 2);
    expect(s.perm("target").currentDP).toBe(5000);
    advance(s.engine).endMainPhaseIfOpen(0);
    await nextOwnTurn;
  });
});

describe("BT20-043 Varodurumon — KB Q&A rulings", () => {
  it("lets me choose the order of the DNA result's [When Digivolving] and [When Attacking] effects after its End of Your Turn attack (Q4361)", async () => {
    for (const [firstCardId, expectedOrder] of [
      ["BT16-036", ["WhenDigivolving", "WhenAttacking"]],
      ["BT20-043", ["WhenAttacking", "WhenDigivolving"]],
    ] as const) {
      const s = setupEngine(
        {
          0: {
            battleArea: [
              { card: "BT20-043", as: "varodurumon" },
              { card: "BT20-036", as: "bancho" },
            ],
            hand: [{ card: "BT16-036", as: "chaosmon" }],
            deck: ["BT1-010", "BT1-010"],
            security: ["BT1-010", "BT1-010"],
          },
          1: {
            battleArea: [{ card: "BT20-010", dp: 30000, as: "target" }],
            deck: ["BT1-010", "BT1-010"],
            security: ["BT1-010", "BT1-010", "BT1-010", "BT1-010", "BT1-010"],
          },
        },
        { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true, preferTriggerKeys: [firstCardId] },
      );
      s.state.memory = 5;
      const ownTurn = s.engine.runOneTurn();
      await advance(s.engine).waitForMainPhase(0);
      advance(s.engine).endMainPhaseIfOpen(0);
      await ownTurn;
      await settle(() => s.state.pendingDecision === undefined);

      const attacks = s.events.filter((event) => event.kind === "attackDeclared");
      expect(attacks.map((event) => event.attackerCardId)).toEqual(["BT16-036"]);
      const endOfTurnSources = s.events.flatMap((event) =>
        event.kind === "effectTriggered" && event.printedTiming === "EndOfYourTurn" ? [event.sourceCardId] : [],
      );
      expect(endOfTurnSources).toEqual(["BT20-043"]);
      const simultaneous = s.decisions.find(
        ({ req }) => req.kind === "orderTriggers" && req.options?.triggerCardIds?.includes("BT16-036"),
      );
      expect(simultaneous?.seat).toBe(0);
      expect(simultaneous?.req.options?.triggerCardIds).toEqual(["BT16-036", "BT20-043"]);
      expect(simultaneous?.req.options?.triggerTimings).toEqual(["WhenDigivolving", "WhenAttacking"]);
      const afterAttack = s.events.slice(s.events.findIndex((event) => event.kind === "attackDeclared"));
      expect(
        afterAttack.flatMap((event) =>
          event.kind === "effectTriggered" && event.sourcePermanentId === attacks[0]!.attackerPermanentId
            ? [event.printedTiming]
            : [],
        ),
      ).toEqual(expectedOrder);
    }
  });

  it("cannot attack with a second copy's End of Your Turn effect while the first copy's attack is in progress (Q4362)", async () => {
    const preferred: string[] = [];
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT20-043", as: "firstVarodurumon" },
            { card: "BT20-043", as: "secondVarodurumon" },
            { card: "BT11-072", as: "firstPartner" },
            { card: "BT11-072", as: "secondPartner" },
          ],
          hand: ["BT16-036", "BT16-036"],
          deck: ["BT1-010", "BT1-010"],
          security: ["BT1-010", "BT1-010"],
        },
        1: {
          deck: ["BT1-010", "BT1-010"],
          security: ["BT1-010", "BT1-010", "BT1-010", "BT1-010", "BT1-010"],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true, preferInstanceIds: preferred },
    );
    preferred.push(s.perm("firstPartner").permanentId, s.perm("secondPartner").permanentId);
    s.state.memory = 5;
    const ownTurn = s.engine.runOneTurn();
    await advance(s.engine).waitForMainPhase(0);
    advance(s.engine).endMainPhaseIfOpen(0);
    await ownTurn;
    await settle(() => s.state.pendingDecision === undefined);

    const attacks = s.events.filter((event) => event.kind === "attackDeclared");
    expect(attacks).toHaveLength(1);
    const attackerId = attacks[0]!.attackerPermanentId;
    const chaosmons = s.state.players[0]!.battleArea.filter((permanent) => permanent.topCard.cardId === "BT16-036");
    expect(chaosmons).toHaveLength(2);
    const secondChaosmon = chaosmons.find((permanent) => permanent.permanentId !== attackerId)!;
    expect(secondChaosmon.stack.map((card) => card.cardId)).toEqual(["BT11-072", "BT20-043"]);
    expect(secondChaosmon.isSuspended).toBe(false);

    const attackIndex = s.events.indexOf(attacks[0]!);
    const securityCheckIndex = s.events.findIndex((event) => event.kind === "securityChecked");
    const secondEffectIndex = s.events.findIndex(
      (event, index) => index > attackIndex && event.kind === "effectTriggered" && event.timing === "OnEndTurn",
    );
    expect(secondEffectIndex).toBeGreaterThan(attackIndex);
    expect(secondEffectIndex).toBeLessThan(securityCheckIndex);
  });
});
