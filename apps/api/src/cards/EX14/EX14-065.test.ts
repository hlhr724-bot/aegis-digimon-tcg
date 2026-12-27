import { describe, expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { Phase } from "@aegis/shared/schema/enums";
import { advance } from "#api/engine/testkit/advance";
import { drainMicrotasks, setupEngine, settle } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const cardId = "EX14-065";
const satanMode = "EX14-062";
const chaosMode = "EX14-051";
const lucemon = "BT4-115";
const whiteLucemon = "BT18-086";
const redLevelThree = "BT1-009";
const blueLevelThree = "BT1-027";
const blackLevelThree = "BT2-052";
const levelFour = "BT1-014";
const levelFive = "BT1-020";
const levelSix = "BT1-080";
const deleteOne = "ST1-16";
const returnOne = "ST2-16";
const deleteHighestPlayCost = "BT6-106";

type Setup = ReturnType<typeof setupEngine>;

const battleCardIds = (s: Setup, seat: 0 | 1) => s.state.players[seat]!.battleArea.map(({ topCard }) => topCard.cardId);
const larvaPrompts = (s: Setup) =>
  s.decisions.filter(({ req }) => req.kind === "optional" && req.sourceCardId === cardId);

async function useOption(s: Setup) {
  s.state.memory = 10;
  await s.ready();
  const option = s.inst("option").instanceId;
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: option })).toEqual({ ok: true });
  await settle(
    () =>
      s.state.pendingDecision === undefined &&
      s.state.players[0]!.trash.some(({ instanceId }) => instanceId === option),
  );
  await drainMicrotasks();
}

describe("EX14-065 Lucemon: Larva", () => {
  it("matches the printed card", () => {
    expect(getCardDefinition(cardId)).toMatchObject({
      nameEn: "Lucemon: Larva",
      nameJp: "ルーチェモン：ラルバ",
      colors: ["White"],
      level: 6,
      playCost: 6,
      dp: 0,
      evoCosts: [],
      forms: ["Mega"],
      attributes: ["Virus"],
      types: ["Demon God", "Pride"],
      rarity: "R",
    });
  });

  it("when played, deletes only a Digimon with the lowest level", async () => {
    const s = setupEngine({
      0: { battleArea: [lucemon], hand: [{ card: cardId, as: "larva" }] },
      1: { battleArea: [levelFive, { card: levelFour, as: "chosen" }, { card: levelFour, as: "other" }] },
    });
    s.state.memory = 6;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("larva").instanceId })).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "chooseTargets");
    const decision = s.decisions.at(-1)!;
    expect(decision.seat).toBe(0);
    expect([...decision.req.options!.candidateInstanceIds!].sort()).toEqual(
      [s.perm("chosen").permanentId, s.perm("other").permanentId].sort(),
    );
    expect(
      s.engine.applyIntent(0, {
        type: "respondDecision",
        decisionId: decision.req.decisionId,
        response: { kind: "chooseTargets", instanceIds: [s.perm("chosen").permanentId] },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.players[1]!.battleArea.length === 2);
    expect(battleCardIds(s, 1)).toEqual([levelFive, levelFour]);
    expect(battleCardIds(s, 0)).toEqual([lucemon, cardId]);
    expect(s.state.memory).toBe(0);
  });

  it("is deleted for having 0 DP before its [On Play] effect activates without a non-white [Lucemon]", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [levelFive], hand: [{ card: cardId, as: "larva" }] },
        1: { battleArea: [levelFour] },
      },
      { autoSelectCards: true },
    );
    s.state.memory = 6;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("larva").instanceId })).toEqual({ ok: true });
    await settle(() => s.state.players[0]!.trash.length === 1);
    await drainMicrotasks();
    expect(battleCardIds(s, 0)).toEqual([levelFive]);
    expect(battleCardIds(s, 1)).toEqual([levelFour]);
  });

  it("when moved in the breeding phase, deletes the opponent's lowest level Digimon", async () => {
    const s = setupEngine(
      {
        0: {
          breeding: { card: cardId, as: "larva" },
          battleArea: [lucemon],
          deck: [redLevelThree, redLevelThree],
        },
        1: { battleArea: [levelFive, levelFour], deck: [redLevelThree] },
      },
      { autoSelectCards: true },
    );
    await s.ready();
    const loop = s.engine.startTurnLoop();
    await settle(() => s.state.phase === Phase.Breeding);
    expect(s.engine.applyIntent(0, { type: "moveFromBreeding", permanentId: s.perm("larva").permanentId })).toEqual({
      ok: true,
    });
    await advance(s.engine).waitForMainPhase(0);
    expect(battleCardIds(s, 0)).toEqual([lucemon, cardId]);
    expect(battleCardIds(s, 1)).toEqual([levelFive]);
    expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
    await loop;
  });

  it.each([
    { attacker: levelSix, extra: levelFour, survivors: [levelSix], battled: true },
    { attacker: levelFour, extra: levelSix, survivors: [levelSix], battled: false },
  ])(
    "when checked from security by $attacker, deletes the lowest level Digimon first",
    async ({ attacker, extra, survivors, battled }) => {
      const s = setupEngine(
        {
          0: { security: [{ card: cardId, as: "larva" }, redLevelThree] },
          1: { battleArea: [{ card: attacker, as: "attacker" }, extra] },
        },
        { autoSelectCards: true },
      );
      s.state.turnSeat = 1;
      const larva = s.inst("larva").instanceId;
      await s.ready();
      expect(
        s.engine.applyIntent(1, {
          type: "attack",
          attackerPermanentId: s.perm("attacker").permanentId,
          target: { kind: "player" },
        }),
      ).toEqual({ ok: true });
      await settle(() => s.state.players[0]!.trash.some(({ instanceId }) => instanceId === larva));
      await settle(() => !observe(s.engine).isAttacking());
      expect(battleCardIds(s, 1)).toEqual(survivors);
      const check = s.events.find((event) => event.kind === "securityChecked");
      expect(check?.kind === "securityChecked" && check.battle !== undefined).toBe(battled);
    },
  );

  it.each([
    { name: "deletion", option: deleteOne, color: redLevelThree, target: satanMode },
    { name: "deletion", option: deleteOne, color: redLevelThree, target: chaosMode },
    { name: "deletion", option: deleteOne, color: redLevelThree, target: lucemon },
    { name: "return to hand", option: returnOne, color: blueLevelThree, target: satanMode },
    { name: "return to hand", option: returnOne, color: blueLevelThree, target: whiteLucemon },
  ])("moves from breeding to stop $name of $target, then deletes 1 Digimon", async ({ option, color, target }) => {
    const preferInstanceIds: string[] = [];
    const s = setupEngine(
      {
        0: { battleArea: [levelFive, color], hand: [{ card: option, as: "option" }] },
        1: { breeding: { card: cardId, as: "larva" }, battleArea: [{ card: target, as: "target" }, lucemon] },
      },
      { autoAcceptOptional: true, autoSelectCards: true, preferInstanceIds },
    );
    preferInstanceIds.push(s.perm("target").permanentId, s.inst("target").instanceId);
    await useOption(s);
    expect(larvaPrompts(s)).toHaveLength(1);
    expect(s.state.players[1]!.breeding).toBeUndefined();
    expect(battleCardIds(s, 1)).toEqual([target, lucemon, cardId]);
    expect(s.state.players[1]!.hand).toHaveLength(0);
    expect(battleCardIds(s, 0)).toEqual([levelFive]);
  });

  it("saves every [Lucemon] Digimon that would leave at the same time with 1 move", async () => {
    const s = setupEngine(
      {
        0: { battleArea: [blackLevelThree, levelFive], hand: [{ card: deleteHighestPlayCost, as: "option" }] },
        1: { breeding: { card: cardId, as: "larva" }, battleArea: [satanMode, satanMode, "EX14-077"] },
      },
      { autoAcceptOptional: true, autoSelectCards: true },
    );
    await useOption(s);
    expect(larvaPrompts(s)).toHaveLength(1);
    expect(battleCardIds(s, 1)).toEqual([satanMode, satanMode, cardId]);
    expect(battleCardIds(s, 0)).toEqual([levelFive]);
  });

  it.each([
    { name: "the player declines", target: satanMode, zone: "breeding", prompts: 1, accept: false },
    { name: "the Digimon has another name", target: "EX14-077", zone: "breeding", prompts: 0, accept: true },
    { name: "Larva is in the battle area", target: satanMode, zone: "battle", prompts: 0, accept: true },
  ])("does not stop the deletion when $name", async ({ target, zone, prompts, accept }) => {
    const s = setupEngine(
      {
        0: { battleArea: [redLevelThree], hand: [{ card: deleteOne, as: "option" }] },
        1: {
          ...(zone === "breeding" ? { breeding: { card: cardId, as: "larva" } } : {}),
          battleArea: [{ card: target, as: "target" }, ...(zone === "battle" ? [cardId, lucemon] : [])],
        },
      },
      {
        autoSelectCards: true,
        ...(accept ? { autoAcceptOptional: true } : { autoDeclineOptional: true }),
      },
    );
    await useOption(s);
    expect(larvaPrompts(s)).toHaveLength(prompts);
    expect(battleCardIds(s, 1)).toEqual(zone === "battle" ? [cardId, lucemon] : []);
    expect(s.state.players[1]!.breeding?.topCard.cardId).toBe(zone === "breeding" ? cardId : undefined);
    expect(battleCardIds(s, 0)).toEqual([redLevelThree]);
  });

  it.each([
    { ally: lucemon, survives: true },
    { ally: whiteLucemon, survives: false },
    { ally: levelFive, survives: false },
  ])("keeps 0 DP Digimon from being deleted in battle beside $ally: $survives", async ({ ally, survives }) => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: cardId, as: "larva", suspended: true }, ally] },
        1: { battleArea: [{ card: levelSix, as: "attacker" }] },
      },
      { autoSelectCards: true },
    );
    s.state.turnSeat = 1;
    const larva = s.inst("larva").instanceId;
    await s.ready();
    expect(
      s.engine.applyIntent(1, {
        type: "attack",
        attackerPermanentId: s.perm("attacker").permanentId,
        target: { kind: "permanent", permanentId: s.perm("larva").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.events.some(({ kind }) => kind === "attackDeclared") && !observe(s.engine).isAttacking());
    await drainMicrotasks();
    expect(s.state.players[0]!.battleArea.some(({ topCard }) => topCard.instanceId === larva)).toBe(survives);
  });
});
