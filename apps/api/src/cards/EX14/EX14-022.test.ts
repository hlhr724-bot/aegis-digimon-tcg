import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { advance } from "#api/engine/testkit/advance";
import { attackPlayer } from "#api/engine/testkit/attackPlayer";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const card = "EX14-022";
const filler = Array<string>(8).fill("BT1-013");
const automatic = { autoAcceptOptional: true, autoSelectCards: true, declinePrompts: ["Blocker"] };

it("Youkomon matches the printed identity", () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Youkomon",
    nameJp: "ヨウコモン",
    colors: ["Yellow", "Purple"],
    kinds: ["Digimon"],
    level: 4,
    playCost: 4,
    dp: 4000,
    forms: ["Champion"],
    attributes: ["Data"],
    types: ["Mysterious Beast"],
    rarity: "C",
  });
});

it("Youkomon has Blocker and does not pass it on as an inherited effect", async () => {
  const s = setupEngine({
    0: {
      battleArea: [
        { card, as: "youkomon" },
        { card: "BT1-057", as: "host", under: [card] },
      ],
    },
  });
  await s.ready();
  expect(observe(s.engine).hasKeyword(s.perm("youkomon"), "Blocker")).toBe(true);
  expect(observe(s.engine).hasKeyword(s.perm("host"), "Blocker")).toBe(false);
});

it("Youkomon weakens 1 opposing Digimon on play until the opponent's turn ends", async () => {
  const preferred: string[] = [];
  const s = setupEngine(
    {
      0: { hand: [{ card, as: "youkomon" }, "BT1-009"], deck: filler, security: filler },
      1: {
        battleArea: [
          { card: "BT1-013", as: "other" },
          { card: "BT1-020", as: "target" },
        ],
        deck: filler,
        security: filler,
        hand: ["BT1-009"],
      },
    },
    { ...automatic, preferInstanceIds: preferred },
  );
  preferred.push(s.perm("target").permanentId);
  await s.ready();
  const view = observe(s.engine);
  const [otherDP, targetDP] = [s.perm("other").currentDP, s.perm("target").currentDP];
  const expectWeakened = (weakened: boolean) => {
    expect(s.perm("target").currentDP).toBe(targetDP - (weakened ? 3000 : 0));
    expect(view.keywordAmount(s.perm("target"), "SecurityAttack")).toBe(weakened ? -1 : 0);
    expect(s.perm("other").currentDP).toBe(otherDP);
    expect(view.keywordAmount(s.perm("other"), "SecurityAttack")).toBe(0);
  };
  const loop = s.engine.startTurnLoop();
  await advance(s.engine).waitForMainPhase(0);
  s.state.memory = 10;
  expectWeakened(false);
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("youkomon").instanceId })).toEqual({
    ok: true,
  });
  await settle(() => s.perm("target").currentDP !== targetDP && !s.state.pendingDecision);
  expectWeakened(true);

  expect(s.engine.applyIntent(0, { type: "endPhase" })).toEqual({ ok: true });
  await advance(s.engine).waitForMainPhase(1);
  expectWeakened(true);

  expect(s.engine.applyIntent(1, { type: "endPhase" })).toEqual({ ok: true });
  await advance(s.engine).waitForMainPhase(0);
  expectWeakened(false);
  expect(s.engine.applyIntent(0, { type: "surrender" })).toEqual({ ok: true });
  await loop;
});

it("Youkomon weakens the Digimon that deletes it in battle", async () => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card, as: "youkomon" }] },
      1: { battleArea: [{ card: "BT1-024", as: "winner", suspended: true }] },
    },
    automatic,
  );
  await s.ready();
  const winnerDP = s.perm("winner").currentDP;
  expect(
    s.engine.applyIntent(0, {
      type: "attack",
      attackerPermanentId: s.perm("youkomon").permanentId,
      target: { kind: "permanent", permanentId: s.perm("winner").permanentId },
    }),
  ).toEqual({ ok: true });
  await settle(() => !observe(s.engine).isAttacking() && !s.state.pendingDecision);
  expect(s.state.players[0]!.trash.map(({ cardId }) => cardId)).toEqual([card]);
  expect(s.perm("winner").currentDP).toBe(winnerDP - 3000);
  expect(observe(s.engine).keywordAmount(s.perm("winner"), "SecurityAttack")).toBe(-1);
});

it("Youkomon's inherited effect gives -2000 DP once per turn when its owner's security is removed", async () => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: "BT1-057", as: "host", under: [card] }], security: filler },
      1: { battleArea: [{ card: "BT1-024", as: "rival" }], security: filler },
    },
    automatic,
  );
  await s.ready();
  const rivalDP = s.perm("rival").currentDP;
  await attackPlayer({ setup: s, seat: 0, attacker: s.perm("host") });
  expect(s.state.players[1]!.security).toHaveLength(filler.length - 1);
  expect(s.perm("rival").currentDP).toBe(rivalDP);

  for (const removed of [1, 2]) {
    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() => s.perm("rival").currentDP === rivalDP - 2000 && !s.state.pendingDecision);
    expect(s.state.players[0]!.security).toHaveLength(filler.length - removed);
    expect(s.perm("rival").currentDP).toBe(rivalDP - 2000);
  }
});
