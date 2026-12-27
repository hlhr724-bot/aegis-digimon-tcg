import { describe, expect, it } from "vitest";
import { type CompiledCard, compiledEffects, Phase } from "@aegis/shared";
import { registerIrCard } from "../../engine/effects/interpreter.js";
import { advance } from "../../engine/testkit/advance.js";
import { observe } from "../../engine/testkit/observe.js";
import { drainMicrotasks, settleAcrossTimers, setupEngine, settle } from "../../engine/testkit/harness.js";
import { compiled } from "./BT17-080.js";
import "./index.js";
import "../BT12/BT12-018.js";

describe("BT17-080 Takato Matsuki", () => {
  it("gains memory for a Guilmon, Growlmon, or Gallantmon Digimon", () => {
    expect(compiled.effects?.[0]).toMatchObject({
      trigger: "StartOfYourMainPhase",
      actions: [
        {
          kind: "GainMemory",
          amount: 1,
          condition: {
            kind: "youHave",
            filter: {
              zone: "battleArea",
              nameOrTrait: [{ tokens: ["Guilmon", "Growlmon", "Gallantmon"], match: "name" }],
            },
          },
        },
      ],
    });
  });

  it("optionally evolves a Guilmon into Gallantmon for free after placing all three Trash cards", () => {
    expect(compiled.effects?.[1]).toMatchObject({
      trigger: "EndOfYourTurn",
      actions: [
        {
          kind: "Digivolve",
          target: { filter: { nameOrTrait: [{ tokens: ["Guilmon"], match: "nameExact" }] } },
          into: { nameOrTrait: [{ tokens: ["Gallantmon"], match: "nameExact" }] },
          from: ["hand"],
          payCost: false,
          ignoreRequirements: true,
          optional: true,
          abortOnDecline: true,
          cost: {
            kind: "place",
            destination: "digivolutionStack",
            position: "bottom",
            target: { filter: { nameOrTrait: [{ tokens: ["Takato Matsuki"], match: "nameExact" }], isSelfRef: true } },
          },
          additionalCosts: [
            {
              kind: "place",
              target: { from: ["trash"], filter: { nameOrTrait: [{ tokens: ["Growlmon"], match: "nameExact" }] } },
            },
            {
              kind: "place",
              target: { from: ["trash"], filter: { nameOrTrait: [{ tokens: ["WarGrowlmon"], match: "nameExact" }] } },
            },
          ],
        },
      ],
    });
  });

  it("plays itself from Security without paying its cost", () => {
    expect(compiled.effects?.[2]).toMatchObject({
      trigger: "Security",
      isSecurity: true,
      actions: [{ kind: "PlayWithoutCost", payCost: false, target: { isSelf: true } }],
    });
  });

  it("naturally plays from Security and gains memory at main-phase start", async () => {
    const security = setupEngine(
      {
        0: { battleArea: [{ card: "BT17-063", as: "attacker" }] },
        1: { security: [{ card: "BT17-080", as: "takato" }] },
      },
      { autoSelectCards: true },
    );
    security.state.turnSeat = 0;
    await security.ready();
    expect(
      security.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: security.perm("attacker").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => security.state.players[1]!.battleArea.some((p) => p.topCard.cardId === "BT17-080"));
    expect(security.state.players[1]!.battleArea.some((p) => p.topCard.cardId === "BT17-080")).toBe(true);

    const main = setupEngine({
      0: {
        battleArea: [
          { card: "BT17-080", as: "mainTamer" },
          { card: "BT17-008", as: "guilmon" },
        ],
      },
      1: { battleArea: ["BT17-063"] },
    });
    main.state.memory = 0;
    main.state.turnSeat = 0;
    await main.ready();
    await advance(main.engine).runTurn(0);
    expect(
      main.events.some(
        (event) =>
          event.kind === "memoryChanged" &&
          "reason" in event &&
          event.reason === "gainMemory" &&
          event.from === 0 &&
          event.to === 1,
      ),
    ).toBe(true);
  });

  it("naturally places the required Trash cards and evolves Guilmon into Gallantmon", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT17-080", as: "takato" },
            { card: "BT17-008", as: "guilmon" },
          ],
          hand: [{ card: "BT17-016", as: "gallantmon" }],
          trash: [
            { card: "BT17-010", as: "growlmon" },
            { card: "BT17-013", as: "warGrowlmon" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 0;
    await s.ready();
    await advance(s.engine).runTurn(0);
    await settle(() => s.perm("guilmon").topCard.cardId === "BT17-016");

    expect(s.perm("guilmon").topCard.cardId).toBe("BT17-016");
    expect(s.perm("guilmon").stack.map((card) => card.cardId)).toEqual(
      expect.arrayContaining(["BT17-008", "BT17-080", "BT17-010", "BT17-013"]),
    );
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("gallantmon").instanceId)).toBe(false);
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT17-080")).toBe(false);
  });

  it("does not count a Guilmon that sits in the breeding area", async () => {
    const breedingOnly = setupEngine({
      0: {
        battleArea: [{ card: "BT17-080", as: "mainTamer" }],
        breeding: { card: "BT17-008", as: "raised" },
        hand: ["BT1-009"],
      },
    });
    breedingOnly.state.memory = 0;
    breedingOnly.state.turnSeat = 0;
    await breedingOnly.ready();
    const loop = breedingOnly.engine.startTurnLoop();
    for (let tick = 0; tick < 400 && breedingOnly.state.phase !== Phase.Main; tick += 1) {
      if (breedingOnly.state.phase === Phase.Breeding) {
        breedingOnly.engine.applyIntent(0, { type: "endPhase" });
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    expect(breedingOnly.state.phase).toBe(Phase.Main);
    expect(breedingOnly.perm("raised").topCard.cardId).toBe("BT17-008");
    expect(
      breedingOnly.events.some(
        (event) => event.kind === "memoryChanged" && "reason" in event && event.reason === "gainMemory",
      ),
    ).toBe(false);
    expect(breedingOnly.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("refuses a near-name host: [Guilmon] is exact, so Guilmon (X Antibody) is not a legal host", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT17-080", as: "takato" },
            { card: "BT9-009", as: "guilmonX" },
          ],
          hand: [{ card: "BT17-016", as: "gallantmon" }],
          trash: [
            { card: "BT17-010", as: "growlmon" },
            { card: "BT17-013", as: "warGrowlmon" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 0;
    await s.ready();
    await advance(s.engine).runTurn(0);

    expect(s.perm("guilmonX").topCard.cardId).toBe("BT9-009");
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT17-080")).toBe(true);
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === s.inst("growlmon").instanceId)).toBe(true);
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === s.inst("warGrowlmon").instanceId)).toBe(true);
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("gallantmon").instanceId)).toBe(true);
  });

  it("refuses a near-name cost card: BlackGrowlmon cannot stand in for [Growlmon]", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT17-080", as: "takato" },
            { card: "BT17-008", as: "guilmon" },
          ],
          hand: [{ card: "BT17-016", as: "gallantmon" }],
          trash: [
            { card: "EX4-008", as: "blackGrowlmon" },
            { card: "BT17-013", as: "warGrowlmon" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 0;
    await s.ready();
    await advance(s.engine).runTurn(0);

    expect(s.perm("guilmon").topCard.cardId).toBe("BT17-008");
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === s.inst("blackGrowlmon").instanceId)).toBe(true);
    expect(s.state.players[0]!.trash.some((card) => card.instanceId === s.inst("warGrowlmon").instanceId)).toBe(true);
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("gallantmon").instanceId)).toBe(true);
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.topCard.cardId === "BT17-080")).toBe(true);
  });

  it("Q2853: places the cost cards even when the digivolve itself is declined", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT17-080", as: "takato" },
            { card: "BT17-008", as: "guilmon" },
          ],
          hand: [{ card: "BT17-016", as: "gallantmon" }],
          trash: [
            { card: "BT17-010", as: "growlmon" },
            { card: "BT17-013", as: "warGrowlmon" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, declinePrompts: ["Takato Matsuki"] },
    );
    s.state.turnSeat = 0;
    await s.ready();
    await advance(s.engine).runTurn(0);

    expect(s.perm("guilmon").topCard.cardId).toBe("BT17-008");
    expect(s.perm("guilmon").stack.map((card) => card.cardId)).toEqual(
      expect.arrayContaining(["BT17-080", "BT17-010", "BT17-013"]),
    );
    expect(s.state.players[0]!.hand.some((card) => card.instanceId === s.inst("gallantmon").instanceId)).toBe(true);
  });

  it("places only the copy of [Takato Matsuki] that owns the trigger, not a second copy", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT17-080", as: "takatoA" },
            { card: "BT17-080", as: "takatoB" },
            { card: "BT17-008", as: "guilmon" },
          ],
          hand: [{ card: "BT17-016", as: "gallantmon" }],
          trash: [
            { card: "BT17-010", as: "growlmon" },
            { card: "BT17-013", as: "warGrowlmon" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    s.state.turnSeat = 0;
    await s.ready();
    const takatoAId = s.perm("takatoA").topCard.instanceId;
    const takatoBId = s.perm("takatoB").topCard.instanceId;
    await advance(s.engine).runTurn(0);
    await settle(() => s.perm("guilmon").topCard.cardId === "BT17-016");

    const placedTamers = s
      .perm("guilmon")
      .stack.filter((card) => card.cardId === "BT17-080")
      .map((card) => card.instanceId);
    expect(placedTamers).toHaveLength(1);
    expect([takatoAId, takatoBId]).toContain(placedTamers[0]);
    expect(s.state.players[0]!.battleArea.filter((permanent) => permanent.topCard.cardId === "BT17-080")).toHaveLength(
      1,
    );
  });
});

describe("BT17-080 Takato Matsuki — KB Q&A rulings", () => {
  it("lets a [Gallantmon] digivolved at End of Your Turn attack with <Blitz> while the opponent has memory (Q2854)", async () => {
    // No printed [Gallantmon] has <Blitz>, so the question's hypothetical card is a Gallantmon
    // whose only effect is "[When Digivolving] <Blitz>", granted the way the engine grants it.
    const blitzGallantmon: CompiledCard = {
      effects: [
        {
          trigger: "WhenDigivolving",
          actions: [
            {
              kind: "GainKeyword",
              target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
              keyword: { keyword: "Blitz", raw: "＜Blitz＞" },
              duration: "forTheTurn",
            },
          ],
        },
      ],
      coverage: "full",
      residual: [],
    };
    const printedGallantmon = compiledEffects["BT12-018"]!;
    registerIrCard("BT12-018", blitzGallantmon);
    try {
      const mainPhaseControl = setupEngine({
        0: { battleArea: [{ card: "BT17-013", as: "base" }], hand: [{ card: "BT12-018", as: "gallantmon" }] },
      });
      mainPhaseControl.state.memory = 5;
      await mainPhaseControl.ready();
      expect(
        mainPhaseControl.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: mainPhaseControl.perm("base").permanentId,
          instanceId: mainPhaseControl.inst("gallantmon").instanceId,
        }),
      ).toEqual({ ok: true });
      await settle(() => observe(mainPhaseControl.engine).hasKeyword(mainPhaseControl.perm("base"), "Blitz"));

      const s = setupEngine(
        {
          0: {
            battleArea: [
              { card: "BT17-080", as: "takato" },
              { card: "BT17-008", as: "guilmon" },
            ],
            hand: [{ card: "BT12-018", as: "gallantmon" }],
            trash: [
              { card: "BT17-010", as: "growlmon" },
              { card: "BT17-013", as: "warGrowlmon" },
            ],
          },
          1: { security: ["BT1-009", "BT1-011"], deck: ["BT1-012", "BT1-013"] },
        },
        { autoAcceptOptional: true, autoSelectCards: true },
      );
      s.state.turnSeat = 0;
      await s.ready();
      const guilmonId = s.perm("guilmon").permanentId;
      const driver = advance(s.engine);

      const turn = s.engine.runOneTurn();
      await driver.waitForMainPhase(0);
      driver.endMainPhaseIfOpen(0);
      await settleAcrossTimers(() => s.perm("guilmon").topCard.cardId === "BT12-018");
      expect(s.state.memory).toBeLessThan(0);

      await settleAcrossTimers(
        () => s.engine.hasAcceptedBlitzAttack(guilmonId) || s.events.some((event) => event.kind === "turnEnded"),
      );
      const blitzAttack = s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: guilmonId,
        target: { kind: "player" },
      });
      if (blitzAttack.ok) await driver.finishAttack();
      await drainMicrotasks();

      expect(blitzAttack).toEqual({ ok: true });
      expect(s.events.some((event) => event.kind === "attackDeclared" && event.attackerPermanentId === guilmonId)).toBe(
        true,
      );
      expect(s.state.players[1]!.security).toHaveLength(1);
      // The Blitz attack is part of this [When Digivolving] effect, which resolves after it.
      expect(
        s.events.some(
          (event) =>
            event.kind === "effectResolved" &&
            event.sourceCardId === "BT12-018" &&
            event.sourcePermanentId === guilmonId &&
            event.timing === "WhenDigivolving",
        ),
      ).toBe(true);
      await turn;
    } finally {
      registerIrCard("BT12-018", printedGallantmon);
    }
  });
});

describe("GitHub #4907 — optional Takato processing condition", () => {
  it("can decline all placement costs before being asked to warp", async () => {
    const s = setupEngine(
      {
        0: {
          battleArea: [
            { card: "BT17-080", as: "takato" },
            { card: "BT17-008", as: "guil" },
          ],
          hand: [{ card: "BT17-016", as: "gallant" }],
          trash: [
            { card: "BT17-010", as: "growl" },
            { card: "BT17-013", as: "war" },
          ],
        },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    await s.ready();
    await advance(s.engine).runTurn(0);
    expect(s.state.players[0]!.battleArea.some((p) => p.topCard.instanceId === s.inst("takato").instanceId)).toBe(true);
    expect(s.perm("guil").stack).toHaveLength(0);
    expect(s.state.players[0]!.trash.map((c) => c.instanceId)).toEqual(
      expect.arrayContaining([s.inst("growl").instanceId, s.inst("war").instanceId]),
    );
    expect(s.state.players[0]!.hand.some((c) => c.instanceId === s.inst("gallant").instanceId)).toBe(true);
  });
});
