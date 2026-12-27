import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { advance } from "#api/engine/testkit/advance";
import { attackPlayer } from "#api/engine/testkit/attackPlayer";
import { type EngineSetup, setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

const card = "EX14-023";
const securityCards = ["top", "middle", "bottom"].map((as, index) => ({ card: `BT1-01${index}`, as }));

async function answer(s: EngineSetup, kind: string, response: object) {
  await settle(() => s.state.pendingDecision?.kind === kind);
  const { decisionId } = s.state.pendingDecision!;
  expect(
    s.engine.applyIntent(0, { type: "respondDecision", decisionId, response: { kind, ...response } } as never),
  ).toEqual({ ok: true });
  await settle(() => s.state.pendingDecision?.decisionId !== decisionId);
}

async function digivolveDoumon(options = {}, optionCards = { hand: ["ST22-10", "BT10-105"], under: ["ST22-11"] }) {
  const s = setupEngine(
    {
      0: {
        battleArea: [
          { card: "BT10-036", as: "host" },
          { card: "BT17-085", as: "tamer", under: optionCards.under.map((id, i) => ({ card: id, as: `under${i}` })) },
        ],
        hand: [{ card, as: "doumon" }, ...optionCards.hand.map((id, i) => ({ card: id, as: `hand${i}` }))],
        trash: [{ card: "ST22-08", as: "trashedOption" }],
        security: securityCards,
        deck: Array<string>(4).fill("BT1-013"),
      },
      1: { battleArea: [{ card: "BT1-013", as: "rival", dp: 20000 }] },
    },
    options,
  );
  s.state.memory = 3;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("host").permanentId,
      instanceId: s.inst("doumon").instanceId,
      useAlternateCost: true,
    }),
  ).toEqual({ ok: true });
  return s;
}

const securityIds = (s: EngineSetup) => s.state.players[0]!.security.map(({ instanceId }) => instanceId);
const idsOf = (s: EngineSetup, names: string[]) => names.map((name) => s.inst(name).instanceId);

it("Doumon matches the printed identity", () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Doumon",
    nameJp: "ドウモン",
    colors: ["Yellow", "Purple"],
    kinds: ["Digimon"],
    level: 5,
    playCost: 6,
    dp: 7000,
    forms: ["Ultimate"],
    attributes: ["Data"],
    types: ["Wizard"],
    rarity: "U",
  });
});

it.each([
  { trashed: "top", optionIndex: 0, kept: ["middle", "bottom"], used: "hand0", unused: "under0" },
  { trashed: "bottom", optionIndex: 1, kept: ["top", "middle"], used: "under0", unused: "hand0" },
])(
  "Doumon trashes the $trashed security card and uses the $used Option",
  async ({ trashed, optionIndex, kept, used, unused }) => {
    const s = await digivolveDoumon();
    const [usedId, unusedId] = idsOf(s, [used, unused]);
    const optionIds = () => [...s.state.players[0]!.hand, ...s.perm("tamer").stack].map(({ instanceId }) => instanceId);
    await answer(s, "optional", { accept: true });
    await answer(s, "chooseOption", { optionIndex });
    expect(s.state.players[0]!.trash.map(({ instanceId }) => instanceId)).toContain(s.inst(trashed).instanceId);
    expect(securityIds(s)).toEqual(idsOf(s, kept));
    await answer(s, "optional", { accept: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    expect([...s.decisions.at(-1)!.req.options!.candidateInstanceIds!].sort()).toEqual(
      idsOf(s, ["hand0", "under0"]).sort(),
    );
    await answer(s, "selectCards", { instanceIds: [usedId] });
    await settle(() => !optionIds().includes(usedId!));
    expect(optionIds()).toContain(unusedId);
    expect(s.state.memory).toBe(0);
  },
);

it("Doumon spends nothing when the player refuses the security cost", async () => {
  const s = await digivolveDoumon({ autoDeclineOptional: true });
  await settle(() => s.perm("host").topCard.cardId === card && !s.state.pendingDecision);
  expect(securityIds(s)).toEqual(idsOf(s, ["top", "middle", "bottom"]));
  expect(s.perm("tamer").stack).toHaveLength(1);
  expect(s.perm("rival").currentDP).toBe(20000);
});

it.each([
  { reason: "the player then refuses to use an Option", options: undefined },
  { reason: "there is no matching Option", options: { hand: ["BT10-105"], under: [] } },
])("Doumon pays the security cost and still gives -5000 DP when $reason", async ({ options }) => {
  const s = await digivolveDoumon({ autoSelectCards: true }, options);
  const handSize = s.state.players[0]!.hand.length;
  await answer(s, "optional", { accept: true });
  await answer(s, "chooseOption", { optionIndex: 0 });
  await settle(() => s.state.pendingDecision?.kind === "optional" || s.perm("rival").currentDP === 15000);
  if (s.state.pendingDecision) {
    await answer(s, "optional", { accept: false });
  }
  await settle(() => s.perm("rival").currentDP === 15000 && !s.state.pendingDecision);
  expect(securityIds(s)).toEqual(idsOf(s, ["middle", "bottom"]));
  expect(s.state.players[0]!.hand).toHaveLength(handSize);
});

it("Doumon gives -5000 DP once per turn, only when its owner's security is removed", async () => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card, as: "doumon" }], security: securityCards },
      1: { battleArea: [{ card: "BT1-013", as: "rival", dp: 20000 }], security: ["BT1-013", "BT1-013"] },
    },
    { autoAcceptOptional: true, autoSelectCards: true },
  );
  await s.ready();
  await advance(s.engine).verb.trashFromSecurity(1, 1, { fromTop: true });
  await settle(() => s.state.players[1]!.security.length === 1 && !s.state.pendingDecision);
  expect(s.perm("rival").currentDP).toBe(20000);
  for (const remaining of [2, 1]) {
    await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
    await settle(() => s.perm("rival").currentDP === 15000 && !s.state.pendingDecision);
    expect(s.state.players[0]!.security).toHaveLength(remaining);
  }
});

it.each([
  { host: "BT5-044", label: "Sakuyamon", accept: true, suspended: false, security: 2 },
  {
    host: "EX14-024",
    label: "Kuzuhamon: Maid Mode through its rule name",
    accept: true,
    suspended: false,
    security: 2,
  },
  { host: "BT5-044", label: "Sakuyamon when the player refuses", accept: false, suspended: true, security: 3 },
  { host: "BT1-063", label: "a Digimon without the name", accept: true, suspended: true, security: 2 },
])(
  "Doumon's inherited effect at the end of an attack by $label leaves suspended=$suspended",
  async ({ host, accept, suspended, security }) => {
    const s = setupEngine(
      {
        0: { battleArea: [{ card: host, as: "host", under: [card] }], security: securityCards },
        1: { security: Array<string>(4).fill("BT1-013") },
      },
      { autoAcceptOptional: accept, autoDeclineOptional: !accept, autoSelectCards: true },
    );
    await s.ready();
    await attackPlayer({ setup: s, seat: 0, attacker: s.perm("host") });
    expect(s.perm("host").isSuspended).toBe(suspended);
    expect(securityIds(s)).toEqual(idsOf(s, ["top", "middle", "bottom"]).slice(3 - security));
  },
);
