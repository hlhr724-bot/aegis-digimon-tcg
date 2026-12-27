import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const card = "EX14-021";
const matchingCards = {
  sameName: card,
  renamonInText: "BT17-085",
  lilithmonInText: "EX7-052",
  lustTrait: "EX14-077",
  onmyojutsuTrait: "ST22-10",
  plugInTrait: "ST22-08",
};
const nearMisses = {
  renamonLineWithoutRenamonInText: "BT10-036",
  plugInOnlyInName: "BT10-105",
  unrelated: "BT1-009",
};

async function playRenamon(hand: string[], options = {}) {
  const s = setupEngine(
    {
      0: {
        hand: [{ card, as: "renamon" }, ...hand.map((id, index) => ({ card: id, as: `hand${index}` }))],
        deck: [
          { card: "BT1-010", as: "firstDraw" },
          { card: "BT1-011", as: "secondDraw" },
          { card: "BT1-012", as: "sentinel" },
        ],
      },
    },
    options,
  );
  s.state.memory = 3;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("renamon").instanceId })).toEqual({ ok: true });
  return s;
}

const instanceIds = (cards: Iterable<{ instanceId: string }>) => [...cards].map(({ instanceId }) => instanceId).sort();

it("Renamon matches the printed identity", () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Renamon",
    nameJp: "レナモン",
    colors: ["Yellow", "Purple"],
    kinds: ["Digimon"],
    level: 3,
    playCost: 3,
    dp: 2000,
    forms: ["Rookie"],
    attributes: ["Data"],
    types: ["Beastkin", "Lust", "DATA SQUAD"],
    rarity: "R",
  });
});

it("Renamon offers only cards with the printed text or traits as the trash cost, then draws 2", async () => {
  const s = await playRenamon([...Object.values(matchingCards), ...Object.values(nearMisses)]);
  await settle(() => s.state.pendingDecision?.kind === "selectCards");
  const decision = s.state.pendingDecision!;
  const offered = s.decisions.find(({ req }) => req.decisionId === decision.decisionId)!.req.options!;
  const matchingIds = Object.keys(matchingCards).map((_, index) => s.inst(`hand${index}`).instanceId);
  expect([...offered.candidateInstanceIds!].sort()).toEqual([...matchingIds].sort());

  const paidId = s.inst("hand5").instanceId;
  expect(
    s.engine.applyIntent(0, {
      type: "respondDecision",
      decisionId: decision.decisionId,
      response: { kind: "selectCards", instanceIds: [paidId] },
    }),
  ).toEqual({ ok: true });
  await settle(() => s.state.pendingDecision === undefined && s.state.players[0]!.deck.length === 1);
  const player = s.state.players[0]!;
  expect(instanceIds(player.trash)).toEqual([paidId]);
  expect(instanceIds(player.deck)).toEqual([s.inst("sentinel").instanceId]);
  expect(player.hand).toHaveLength(10);
  expect(instanceIds(player.hand)).toEqual(
    expect.arrayContaining([s.inst("firstDraw").instanceId, s.inst("secondDraw").instanceId]),
  );
  expect(s.state.memory).toBe(0);
});

it.each(Object.entries(matchingCards))("Renamon trashes a %s card to draw 2", async (_label, cost) => {
  const s = await playRenamon([cost], { autoAcceptOptional: true, autoSelectCards: true });
  await settle(() => s.state.pendingDecision === undefined && s.state.players[0]!.deck.length === 1);
  const player = s.state.players[0]!;
  expect(instanceIds(player.trash)).toEqual([s.inst("hand0").instanceId]);
  expect(instanceIds(player.hand)).toEqual([s.inst("firstDraw").instanceId, s.inst("secondDraw").instanceId].sort());
});

it.each([
  { reason: "the hand has no matching card", hand: Object.values(nearMisses), options: { autoAcceptOptional: true } },
  { reason: "the player declines", hand: [matchingCards.plugInTrait], options: { autoDeclineOptional: true } },
])("Renamon neither trashes nor draws when $reason", async ({ hand, options }) => {
  const s = await playRenamon(hand, { ...options, autoSelectCards: true });
  await settle(() => s.state.pendingDecision === undefined && s.state.players[0]!.battleArea.length === 1);
  const player = s.state.players[0]!;
  expect(instanceIds(player.hand)).toEqual(hand.map((_, index) => s.inst(`hand${index}`).instanceId).sort());
  expect(player.trash).toHaveLength(0);
  expect(player.deck).toHaveLength(3);
});

it.each([
  { response: "accepts", accept: true, field: 1, security: 0, trash: 1 },
  { response: "declines", accept: false, field: 0, security: 1, trash: 3 },
])(
  "Renamon grants Barrier to its host in battle and the player $response",
  async ({ accept, field, security, trash }) => {
    const s = setupEngine({
      0: {
        battleArea: [{ card: "BT4-080", as: "host", under: ["EX14-004", card] }],
        security: ["BT1-010"],
      },
      1: { battleArea: [{ card: "ST1-10", as: "defender", suspended: true }] },
    });
    await s.ready();
    const { permanentId } = s.perm("host");
    expect(
      s.engine.applyIntent(0, {
        type: "attack",
        attackerPermanentId: permanentId,
        target: { kind: "permanent", permanentId: s.perm("defender").permanentId },
      }),
    ).toEqual({ ok: true });
    await settle(() => s.events.some(({ kind }) => kind === "barrierPrompt"));
    expect(s.engine.applyIntent(0, { type: "respondBarrier", permanentId, accept })).toEqual({ ok: true });
    await settle(() => !observe(s.engine).isAttacking());
    const player = s.state.players[0]!;
    expect(player.battleArea).toHaveLength(field);
    expect(player.security).toHaveLength(security);
    expect(player.trash).toHaveLength(trash);
  },
);

it("Renamon has no Barrier of its own", async () => {
  const s = setupEngine({
    0: {
      battleArea: [
        { card, as: "renamon" },
        { card: "BT4-080", as: "host", under: [card] },
      ],
    },
  });
  await s.ready();
  expect(observe(s.engine).hasKeyword(s.perm("renamon"), "Barrier")).toBe(false);
  expect(observe(s.engine).hasKeyword(s.perm("host"), "Barrier")).toBe(true);
});
