import { describe, expect, it } from "vitest";
import { getCardDefinition, type CardDefinition, type Permanent } from "@aegis/shared";
import { advance } from "../../engine/testkit/advance.js";
import {
  assertNoLoudGap,
  settle,
  setupEngine,
  type CardSpec,
  type EngineSetup,
  type PermanentSpec,
  type SeatSpec,
} from "../../engine/testkit/harness.js";
import { observe } from "../../engine/testkit/observe.js";
import "../index.js";
import { compiled } from "./BT23-037.js";

function permanentWithTop(s: EngineSetup, instanceId: string): Permanent | undefined {
  return s.state.players[0]!.battleArea.find((permanent) => permanent.topCard?.instanceId === instanceId);
}

function definitionOf(cardId: string): CardDefinition {
  return getCardDefinition(cardId) as CardDefinition;
}

function printedText(text: string | undefined): string {
  return (text ?? "").replaceAll("\u00a0", " ");
}

describe("BT23-037 Tentomon", () => {
  it("matches the printed catalog record and the compiled clauses", () => {
    expect(definitionOf("BT23-037")).toMatchObject({
      cardId: "BT23-037",
      nameEn: "Tentomon",
      colors: ["Green", "Yellow"],
      kinds: ["Digimon"],
      level: 3,
      playCost: 3,
      dp: 1000,
      evoCosts: [
        { color: "Green", level: 2, memoryCost: 1 },
        { color: "Yellow", level: 2, memoryCost: 1 },
      ],
      forms: ["Rookie"],
      attributes: ["Vaccine"],
      types: ["Insectoid", "Hudie", "CS"],
    });
    expect(printedText(definitionOf("BT23-037").effectText)).toBe(
      "[Digivolve] Lv.2 w/[CS] trait: Cost 0 \n\n[Your Turn] When this Digimon would digivolve into a Digimon card with the [CS] trait, reduce the digivolution cost by 1.",
    );
    expect(printedText(definitionOf("BT23-037").inheritedEffectText)).toBe(
      "[When Attacking] [Once Per Turn] You may play 1 play cost 5 or lower Digimon card with the [Hudie] trait from your hand without paying the cost. The Digimon this effect played can't digivolve and is deleted at the end of your opponent's turn.",
    );

    expect(compiled.digivolutionRequirement).toEqual([{ level: 2, traits: ["CS"], cost: 0, isAlternate: true }]);
    const yourTurn = compiled.effects.find((effect) => effect.trigger === "YourTurn");
    expect(yourTurn?.actions[0]).toMatchObject({
      kind: "Replacement",
      event: "wouldDigivolve",
      sourceFilter: { isSelfRef: true, zone: "battleArea" },
      into: { controllerDefault: "mine", kind: ["Digimon"], nameOrTrait: [{ tokens: ["CS"], match: "trait" }] },
      actions: [{ kind: "Replacement", event: "wouldDigivolve", mode: "reduceCost", amount: 1 }],
    });
    const inherited = compiled.effects.find((effect) => effect.isInherited === true);
    expect(inherited).toMatchObject({ trigger: "WhenAttacking", isInherited: true, frequency: "OncePerTurn" });
    expect(inherited?.actions[0]).toMatchObject({
      kind: "PlayWithoutCost",
      from: ["hand"],
      payCost: false,
      optional: true,
      abortOnDecline: true,
      bindResultAs: "playedHudie",
      target: {
        count: 1,
        filter: {
          controller: "mine",
          kind: ["Digimon"],
          playCostLte: 5,
          nameOrTrait: [{ tokens: ["Hudie"], match: "trait" }],
        },
      },
    });
    expect(inherited?.actions[1]).toMatchObject({
      kind: "Restrict",
      target: { filter: { boundRef: "playedHudie", kind: ["Digimon"] }, count: "all" },
      restriction: "digivolve",
      duration: "permanent",
    });
    expect(inherited?.actions[2]).toMatchObject({ kind: "DelayedDelete", timing: "endOfOpponentTurn" });
    expect(compiled.coverage).toBe("full");
    expect(compiled.residual).toEqual([]);
  });

  it.each([
    ["battle area, CS, ordinary route", "battleArea", "BT23-041", false, 1, 2],
    ["breeding, CS, ordinary route", "breeding", "BT23-041", false, 0, 3],
    ["battle area, CS, alternate route", "battleArea", "BT23-041", true, 1, 1],
    ["breeding, CS, alternate route", "breeding", "BT23-041", true, 0, 2],
    ["battle area, CS, alternate-only route", "battleArea", "BT23-020", false, 1, 1],
    ["breeding, CS, alternate-only route", "breeding", "BT23-020", false, 0, 2],
    ["battle area, non-CS target", "battleArea", "BT1-051", false, 0, 2],
  ] as const)(
    "reduces the CS digivolution cost by 1 only from the battle area: %s",
    async (_label, zone, into, useAlternateCost, expectedReduction, expectedCost) => {
      const s = setupEngine({
        0: {
          ...(zone === "battleArea"
            ? { battleArea: [{ card: "BT23-037", as: "tentomon" }] }
            : { breeding: { card: "BT23-037", as: "tentomon" } }),
          hand: [{ card: into, as: "into" }],
          deck: ["BT1-009", "BT1-011"],
        },
      });
      s.state.memory = 5;
      await s.ready();
      const tentomonId = s.inst("tentomon").instanceId;
      const intoId = s.inst("into").instanceId;

      expect(observe(s.engine).costReduction("wouldDigivolve", s.perm("tentomon"), definitionOf(into))).toBe(
        expectedReduction,
      );
      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("tentomon").permanentId,
          instanceId: intoId,
          ...(useAlternateCost ? { useAlternateCost: true } : {}),
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm("tentomon").topCard.instanceId === intoId);

      expect(s.state.memory).toBe(5 - expectedCost);
      expect(s.perm("tentomon").topCard.instanceId).toBe(intoId);
      expect(s.perm("tentomon").stack.map((card) => card.instanceId)).toEqual([tentomonId]);
      expect(s.state.players[0]!.deck.map((card) => card.cardId)).toEqual(["BT1-011"]);
      expect(s.state.players[0]!.hand.map((card) => card.cardId)).toEqual(["BT1-009"]);
      assertNoLoudGap(s);
    },
  );

  it("offers no CS reduction on the opponent's turn", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: "BT23-037", as: "tentomon" }], deck: Array(8).fill("BT1-011") },
        1: { security: Array(5).fill("BT1-011"), deck: Array(8).fill("BT1-012") },
      },
      { autoDeclineOptional: true, autoSelectCards: true },
    );
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(observe(s.engine).costReduction("wouldDigivolve", s.perm("tentomon"), definitionOf("BT23-041"))).toBe(1);

    advance(s.engine).endMainPhaseIfOpen(0);
    await advance(s.engine).waitForMainPhase(1);
    expect(s.state.turnSeat).toBe(1);
    expect(observe(s.engine).costReduction("wouldDigivolve", s.perm("tentomon"), definitionOf("BT23-041"))).toBe(0);

    advance(s.engine).endMainPhaseIfOpen(1);
    await advance(s.engine).waitForMainPhase(0);
    expect(observe(s.engine).costReduction("wouldDigivolve", s.perm("tentomon"), definitionOf("BT23-041"))).toBe(1);
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("digivolves for 0 over a level-2 CS card and rejects a level-2 non-CS card", async () => {
    const legal = setupEngine({
      0: {
        breeding: { card: "BT23-002", as: "base" },
        hand: [{ card: "BT23-037", as: "tentomon" }],
        deck: ["BT1-009", "BT1-011"],
      },
    });
    legal.state.memory = 3;
    await legal.ready();
    const baseId = legal.inst("base").instanceId;
    const tentomonId = legal.inst("tentomon").instanceId;
    expect(
      legal.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: legal.perm("base").permanentId,
        instanceId: tentomonId,
        useAlternateCost: true,
      }),
    ).toEqual({ ok: true });
    await settle(() => legal.perm("base").topCard.instanceId === tentomonId);
    expect(legal.state.memory).toBe(3);
    expect(legal.perm("base").stack.map((card) => card.instanceId)).toEqual([baseId]);
    expect(legal.state.players[0]!.hand.map((card) => card.cardId)).toEqual(["BT1-009"]);

    const illegal = setupEngine({
      0: { breeding: { card: "BT1-001", as: "base" }, hand: [{ card: "BT23-037", as: "tentomon" }] },
    });
    illegal.state.memory = 3;
    await illegal.ready();
    expect(
      illegal.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: illegal.perm("base").permanentId,
        instanceId: illegal.inst("tentomon").instanceId,
      }),
    ).toEqual({ ok: false, reason: "invalid-evolution" });
    expect(illegal.state.players[0]!.hand.map((card) => card.cardId)).toEqual(["BT23-037"]);
    expect(illegal.state.memory).toBe(3);
  });

  const inheritedBoard = (): { 0: SeatSpec & { battleArea: PermanentSpec[]; hand: CardSpec[] }; 1: SeatSpec } => ({
    0: {
      battleArea: [{ card: "BT23-050", as: "host", under: [{ card: "BT23-037", as: "tentomon" }] }],
      hand: [
        { card: "BT23-020", as: "eligible" },
        { card: "BT23-055", as: "tooExpensive" },
        { card: "BT1-009", as: "notHudie" },
        { card: "BT23-081", as: "hudieTamer" },
      ],
      trash: [{ card: "BT23-017", as: "trashHudie" }],
      deck: Array(8).fill("BT1-011"),
    },
    1: { security: Array(5).fill("BT1-011"), deck: Array(8).fill("BT1-012") },
  });

  const attackPlayer = (s: EngineSetup) =>
    s.engine.applyIntent(0, {
      type: "attack",
      attackerPermanentId: s.perm("host").permanentId,
      target: { kind: "player" },
    });

  it("plays only a hand Hudie Digimon of play cost 5 or lower when the host attacks", async () => {
    const s = setupEngine(inheritedBoard(), { autoAcceptOptional: true, autoSelectCards: true });
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);

    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("eligible").instanceId) !== undefined);
    await settle(() => !observe(s.engine).isAttacking());

    const played = permanentWithTop(s, s.inst("eligible").instanceId);
    expect(played).toBeDefined();
    expect(played!.stack).toHaveLength(0);
    expect(s.state.players[0]!.battleArea).toHaveLength(2);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId).sort()).toEqual(
      [s.inst("tooExpensive").instanceId, s.inst("notHudie").instanceId, s.inst("hudieTamer").instanceId].sort(),
    );
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toContain(s.inst("trashHudie").instanceId);
    expect(observe(s.engine).isRestricted(played!, "digivolve")).toBe(true);
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("permanently blocks digivolution of the played Digimon while an untouched twin still digivolves", async () => {
    const board = inheritedBoard();
    const s = setupEngine(
      {
        ...board,
        0: {
          ...board[0],
          battleArea: [...board[0].battleArea, { card: "BT23-020", as: "control" }],
          hand: [...board[0].hand, { card: "BT23-055", as: "secondCyberdramon" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("eligible").instanceId) !== undefined);
    await settle(() => !observe(s.engine).isAttacking());
    const played = permanentWithTop(s, s.inst("eligible").instanceId)!;

    s.state.memory = 8;
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: played.permanentId,
        instanceId: s.inst("tooExpensive").instanceId,
        useAlternateCost: true,
      }),
    ).toMatchObject({ ok: false });
    expect(permanentWithTop(s, s.inst("eligible").instanceId)).toBeDefined();
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("tooExpensive").instanceId);
    expect(s.state.memory).toBe(8);

    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("control").permanentId,
        instanceId: s.inst("secondCyberdramon").instanceId,
        useAlternateCost: true,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.perm("control").topCard.instanceId === s.inst("secondCyberdramon").instanceId);
    expect(s.perm("control").stack.map((card) => card.instanceId)).toEqual([s.inst("control").instanceId]);
    expect(s.state.memory).toBe(5);
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("caps the inherited play at once per turn and resets it on the next own turn", async () => {
    const board = inheritedBoard();
    const s = setupEngine(
      {
        ...board,
        0: {
          ...board[0],
          hand: [
            { card: "BT23-020", as: "eligible" },
            { card: "BT23-020", as: "secondEligible" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);

    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("eligible").instanceId) !== undefined);
    await settle(() => !observe(s.engine).isAttacking());
    expect(permanentWithTop(s, s.inst("eligible").instanceId)).toBeDefined();

    await advance(s.engine).verb.unsuspend([s.perm("host").permanentId]);
    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking());
    expect(permanentWithTop(s, s.inst("secondEligible").instanceId)).toBeUndefined();
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("secondEligible").instanceId);

    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(1);
    expect(permanentWithTop(s, s.inst("secondEligible").instanceId)).toBeUndefined();
    expect(s.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(0);

    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("secondEligible").instanceId) !== undefined);
    expect(permanentWithTop(s, s.inst("secondEligible").instanceId)).toBeDefined();
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("plays nothing and schedules no deletion when the controller declines", async () => {
    const s = setupEngine(inheritedBoard(), { autoDeclineOptional: true, autoSelectCards: true });
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking());

    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.permanentId)).toEqual([
      s.perm("host").permanentId,
    ]);
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("eligible").instanceId);

    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(1);
    expect(s.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.permanentId)).toEqual([
      s.perm("host").permanentId,
    ]);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toEqual([s.inst("trashHudie").instanceId]);
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("deletes the played Digimon at the end of the opponent's turn, not the controller's", async () => {
    const s = setupEngine(inheritedBoard(), { autoAcceptOptional: true, autoSelectCards: true });
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("eligible").instanceId) !== undefined);
    await settle(() => !observe(s.engine).isAttacking());
    const playedId = permanentWithTop(s, s.inst("eligible").instanceId)!.permanentId;
    const playedCardId = s.inst("eligible").instanceId;
    const hostCardId = s.inst("host").instanceId;

    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(1);
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.permanentId === playedId)).toBe(true);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).not.toContain(playedCardId);

    expect(s.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(0);
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.permanentId === playedId)).toBe(false);
    expect(s.state.players[0]!.trash.filter((card) => card.instanceId === playedCardId)).toHaveLength(1);
    expect(s.perm("host").topCard.instanceId).toBe(hostCardId);
    expect(s.perm("host").stack.map((card) => card.instanceId)).toEqual([s.inst("tentomon").instanceId]);
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("offers the newly played Digimon to a pending Alliance on the attacking host", async () => {
    const board = inheritedBoard();
    const s = setupEngine(
      {
        ...board,
        0: {
          ...board[0],
          battleArea: [{ card: "BT23-041", as: "host", dp: 6000, under: [{ card: "BT23-037", as: "tentomon" }] }],
          hand: [{ card: "BT23-050", as: "eligible" }],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(observe(s.engine).hasKeyword(s.perm("host"), "Alliance")).toBe(true);

    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("eligible").instanceId) !== undefined);
    const played = permanentWithTop(s, s.inst("eligible").instanceId)!;
    await settle(() => s.events.some((event) => event.kind === "alliancePrompt"));
    const prompt = s.events.find((event) => event.kind === "alliancePrompt");
    expect(prompt).toBeDefined();
    expect((prompt as { eligibleAllyIds: string[] }).eligibleAllyIds).toContain(played.permanentId);

    const dpBeforeAlliance = s.perm("host").currentDP;
    expect(s.engine.applyIntent(0, { type: "respondAlliance", allyPermanentId: played.permanentId })).toEqual({
      ok: true,
    });
    const allyDP = played.currentDP;
    await settle(() => played.isSuspended);
    expect(played.isSuspended).toBe(true);
    expect(allyDP).toBe(5000);
    expect(dpBeforeAlliance).toBe(9000);
    await settle(() => !observe(s.engine).isAttacking());
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("adds the played ally's DP to the attacking host", async () => {
    const board = inheritedBoard();
    let hostDpDuringBattle = 0;
    const s = setupEngine(
      {
        ...board,
        0: {
          ...board[0],
          battleArea: [{ card: "BT23-041", as: "host", dp: 6000, under: [{ card: "BT23-037", as: "tentomon" }] }],
          hand: [{ card: "BT23-050", as: "eligible" }],
        },
      },
      {
        autoAcceptOptional: true,
        autoSelectCards: true,
        onEvent: () => {
          const host = s.state.players[0]?.battleArea.find((p) => p.permanentId === hostPermanentId);
          if (host !== undefined) hostDpDuringBattle = Math.max(hostDpDuringBattle, host.currentDP);
        },
      },
    );
    const hostPermanentId = s.perm("host").permanentId;
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("eligible").instanceId) !== undefined);
    const played = permanentWithTop(s, s.inst("eligible").instanceId)!;
    await settle(() => s.events.some((event) => event.kind === "alliancePrompt"));
    const dpBeforeAlliance = s.perm("host").currentDP;
    const allyDP = played.currentDP;
    expect(dpBeforeAlliance).toBe(9000);
    expect(allyDP).toBe(5000);
    expect(s.engine.applyIntent(0, { type: "respondAlliance", allyPermanentId: played.permanentId })).toEqual({
      ok: true,
    });
    await settle(() => !observe(s.engine).isAttacking());
    expect(hostDpDuringBattle).toBe(dpBeforeAlliance + allyDP);
    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("keeps the evolution prohibition when the deletion is prevented", async () => {
    const board = inheritedBoard();
    const s = setupEngine(
      {
        ...board,
        0: {
          ...board[0],
          battleArea: [...board[0].battleArea, { card: "BT23-073", as: "eaterBit" }],
        },
      },
      { autoAcceptOptional: true, autoChooseOption: true, autoSelectCards: true },
    );
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("eligible").instanceId) !== undefined);
    await settle(() => !observe(s.engine).isAttacking());
    const playedId = permanentWithTop(s, s.inst("eligible").instanceId)!.permanentId;

    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(1);
    expect(s.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(0);

    const played = s.state.players[0]!.battleArea.find((permanent) => permanent.permanentId === playedId);
    expect(played).toBeDefined();
    expect(played!.topCard.instanceId).toBe(s.inst("eligible").instanceId);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).not.toContain(s.inst("eligible").instanceId);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toContain(s.inst("eaterBit").instanceId);
    expect(s.state.players[0]!.battleArea.map((permanent) => permanent.topCard.instanceId)).not.toContain(
      s.inst("eaterBit").instanceId,
    );
    expect(observe(s.engine).isRestricted(played!, "digivolve")).toBe(true);
    s.state.memory = 8;
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: playedId,
        instanceId: s.inst("tooExpensive").instanceId,
        useAlternateCost: true,
      }),
    ).toMatchObject({ ok: false });
    expect(s.state.players[0]!.hand.map((card) => card.instanceId)).toContain(s.inst("tooExpensive").instanceId);
    expect(played!.topCard.instanceId).toBe(s.inst("eligible").instanceId);
    expect(s.state.memory).toBe(8);
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("resolves the deletion at the same end-of-turn boundary as the opponent's effect", async () => {
    const board = inheritedBoard();
    const s = setupEngine(
      {
        0: { ...board[0], security: Array(5).fill("BT1-011") },
        1: {
          battleArea: [{ card: "BT23-036", as: "bancho", dp: 13000 }],
          security: Array(5).fill("BT1-011"),
          deck: Array(8).fill("BT1-012"),
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("eligible").instanceId) !== undefined);
    await settle(() => !observe(s.engine).isAttacking());
    const playedId = permanentWithTop(s, s.inst("eligible").instanceId)!.permanentId;
    const playedCardId = s.inst("eligible").instanceId;

    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(1);
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.permanentId === playedId)).toBe(true);

    expect(s.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(0);

    expect(
      s.decisions.some(
        (decision) =>
          decision.seat === 1 &&
          decision.req.kind === "selectCards" &&
          (decision.req.options?.candidateInstanceIds ?? []).includes(playedCardId),
      ),
    ).toBe(true);
    expect(s.state.players[0]!.battleArea.some((permanent) => permanent.permanentId === playedId)).toBe(false);
    expect(s.state.players[0]!.trash.filter((card) => card.instanceId === playedCardId)).toHaveLength(1);
    expect(s.state.players[0]!.security).toHaveLength(5);
    expect(s.state.pendingDecision).toBeUndefined();
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("tracks the once-per-turn cap per Tentomon copy, so two hosts each play one Hudie", async () => {
    const board = inheritedBoard();
    const s = setupEngine(
      {
        ...board,
        0: {
          ...board[0],
          battleArea: [
            { card: "BT23-050", as: "host", under: [{ card: "BT23-037", as: "tentomon" }] },
            { card: "BT23-050", as: "secondHost", under: [{ card: "BT23-037", as: "secondTentomon" }] },
          ],
          hand: [
            { card: "BT23-020", as: "eligible" },
            { card: "BT23-020", as: "secondEligible" },
          ],
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);

    expect(attackPlayer(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("eligible").instanceId) !== undefined);
    await settle(() => !observe(s.engine).isAttacking());
    expect(permanentWithTop(s, s.inst("eligible").instanceId)).toBeDefined();

    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: s.perm("secondHost").permanentId,
        target: { kind: "player" },
      }),
    ).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("secondEligible").instanceId) !== undefined);
    await settle(() => !observe(s.engine).isAttacking());
    expect(permanentWithTop(s, s.inst("secondEligible").instanceId)).toBeDefined();
    expect(s.state.players[0]!.hand).toHaveLength(0);
    assertNoLoudGap(s);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });
});

describe("BT23-037 Tentomon — KB Q&A rulings", () => {
  const hudieAttackBoard = (host: string): { 0: SeatSpec; 1: SeatSpec } => ({
    0: {
      battleArea: [{ card: host, as: "host", under: [{ card: "BT23-037", as: "tentomon" }] }],
      hand: [{ card: "BT23-050", as: "hudie" }, "BT1-009", "BT23-055"],
      security: Array(5).fill("BT1-011"),
      deck: Array(8).fill("BT1-011"),
    },
    1: { security: Array(5).fill("BT1-011"), deck: Array(8).fill("BT1-012") },
  });

  const attackWithHost = (s: EngineSetup) =>
    s.engine.applyIntent(0, {
      type: "attack",
      attackerPermanentId: s.perm("host").permanentId,
      target: { kind: "player" },
    });

  it.each([
    ["battle area", 1, 2],
    ["breeding area", 0, 3],
  ] as const)(
    "reduces a [CS] digivolution cost only outside the breeding area: %s (Q5299)",
    async (zone, expectedReduction, expectedCost) => {
      const tentomon: PermanentSpec = { card: "BT23-037", as: "tentomon" };
      const s = setupEngine({
        0: {
          ...(zone === "battle area" ? { battleArea: [tentomon] } : { breeding: tentomon }),
          hand: [{ card: "BT23-041", as: "kabuterimon" }],
          deck: ["BT1-009", "BT1-011"],
        },
      });
      s.state.memory = 5;
      await s.ready();

      expect(observe(s.engine).costReduction("wouldDigivolve", s.perm("tentomon"), definitionOf("BT23-041"))).toBe(
        expectedReduction,
      );
      expect(
        s.engine.applyIntent(0, {
          type: "digivolve",
          permanentId: s.perm("tentomon").permanentId,
          instanceId: s.inst("kabuterimon").instanceId,
        }),
      ).toEqual({ ok: true });
      await settle(() => s.perm("tentomon").topCard.instanceId === s.inst("kabuterimon").instanceId);

      expect(s.state.memory).toBe(5 - expectedCost);
    },
  );

  it("lets the attacking host's <Alliance> suspend the Digimon the inherited effect just played (Q5300)", async () => {
    const s = setupEngine(hudieAttackBoard("BT23-041"), { autoAcceptOptional: true, autoSelectCards: true });
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);

    expect(attackWithHost(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("hudie").instanceId) !== undefined);
    const played = permanentWithTop(s, s.inst("hudie").instanceId)!;
    await settle(() => s.events.some((event) => event.kind === "alliancePrompt"));
    const prompt = s.events.find((event) => event.kind === "alliancePrompt") as { eligibleAllyIds: string[] };
    expect(prompt.eligibleAllyIds).toContain(played.permanentId);

    expect(s.engine.applyIntent(0, { type: "respondAlliance", allyPermanentId: played.permanentId })).toEqual({
      ok: true,
    });
    await settle(() => played.isSuspended && !observe(s.engine).isAttacking());
    expect(played.isSuspended).toBe(true);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it("resolves the turn player's end-of-turn effect before the scheduled deletion (Q5566)", async () => {
    const board = hudieAttackBoard("BT23-050");
    const s = setupEngine(
      {
        0: board[0],
        1: {
          battleArea: [{ card: "BT23-036", as: "bancho", dp: 13000 }],
          security: Array(5).fill("BT1-011"),
          deck: Array(8).fill("BT1-012"),
        },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferTriggerKeys: ["Delete this Digimon"] },
    );
    const loop = s.engine.startTurnLoop();
    await advance(s.engine).waitForMainPhase(0);
    expect(attackWithHost(s)).toEqual({ ok: true });
    await settle(() => permanentWithTop(s, s.inst("hudie").instanceId) !== undefined);
    await settle(() => !observe(s.engine).isAttacking());
    const playedCardId = s.inst("hudie").instanceId;

    expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(1);
    expect(s.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
    await advance(s.engine).waitForMainPhase(0);

    expect(s.decisions.some(({ req }) => req.kind === "orderTriggers")).toBe(false);
    const banchoIndex = s.events.findIndex(
      (event) => event.kind === "effectTriggered" && event.sourceCardId === "BT23-036",
    );
    const deletionIndex = s.events.findIndex(
      (event) => event.kind === "cardsMoved" && event.turnEndDeletion?.deletedCardId === "BT23-050",
    );
    expect(banchoIndex).toBeGreaterThan(-1);
    expect(deletionIndex).toBeGreaterThan(banchoIndex);
    expect(s.state.players[0]!.trash.map((card) => card.instanceId)).toContain(playedCardId);

    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });
});
