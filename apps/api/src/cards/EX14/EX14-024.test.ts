import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { EffectTiming } from "@aegis/shared/schema/enums";
import { advance } from "#api/engine/testkit/advance";
import { playByAssembly } from "#api/engine/testkit/assembly";
import { type EngineSetup, setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

const card = "EX14-024";
const automatic = { autoAcceptOptional: true, autoSelectCards: true, autoChooseOption: true };
const securityCards = ["top", "middle", "bottom"].map((as, index) => ({ card: `BT1-01${index}`, as }));
const playable = {
  renamonInHand: { zone: "hand", card: "EX14-021" },
  youkomonByRuleName: { zone: "hand", card: "EX14-022" },
  kyubimonInTrash: { zone: "trash", card: "ST22-03" },
  tamerWithKyubimonInText: { zone: "trash", card: "BT17-085" },
};
const notPlayable = {
  kyubimonAboveCost: { zone: "hand", card: "BT10-036" },
  optionWithRenamonInText: { zone: "trash", card: "ED01-10" },
  unrelated: { zone: "trash", card: "BT1-009" },
};

async function answer(s: EngineSetup, kind: string, response: object) {
  await settle(() => s.state.pendingDecision?.kind === kind);
  const { decisionId } = s.state.pendingDecision!;
  expect(
    s.engine.applyIntent(0, { type: "respondDecision", decisionId, response: { kind, ...response } } as never),
  ).toEqual({ ok: true });
  await settle(() => s.state.pendingDecision?.decisionId !== decisionId);
}

const fieldIds = (s: EngineSetup) => s.state.players[0]!.battleArea.map(({ topCard }) => topCard.cardId);
const securityIds = (s: EngineSetup) => s.state.players[0]!.security.map(({ instanceId }) => instanceId);
const idsOf = (s: EngineSetup, names: string[]) => names.map((name) => s.inst(name).instanceId);

it("Kuzuhamon: Maid Mode matches the printed identity", () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Kuzuhamon: Maid Mode",
    nameJp: "クズハモン：巫女モード",
    colors: ["Yellow", "Purple"],
    kinds: ["Digimon"],
    level: 6,
    playCost: 12,
    dp: 12000,
    forms: ["Mega"],
    attributes: ["Data"],
    types: ["Shaman"],
    rarity: "SR",
  });
});

it.each([
  { trashed: "top", optionIndex: 0, kept: ["middle", "bottom"] },
  { trashed: "bottom", optionIndex: 1, kept: ["top", "middle"] },
])(
  "Kuzuhamon trashes the $trashed security card and offers only matching cards of cost 5 or lower",
  async ({ optionIndex, kept }) => {
    const candidates = Object.entries({ ...playable, ...notPlayable });
    const inZone = (zone: string) =>
      candidates.filter(([, entry]) => entry.zone === zone).map(([as, entry]) => ({ card: entry.card, as }));
    const s = setupEngine({
      0: { hand: [{ card, as: "maid" }, ...inZone("hand")], trash: inZone("trash"), security: securityCards },
    });
    s.state.memory = 10;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("maid").instanceId })).toEqual({ ok: true });
    await answer(s, "optional", { accept: true });
    await answer(s, "chooseOption", { optionIndex });
    expect(securityIds(s)).toEqual(idsOf(s, kept));
    await answer(s, "optional", { accept: true });
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    const { options } = s.decisions.at(-1)!.req;
    expect([...options!.candidateInstanceIds!].sort()).toEqual(idsOf(s, Object.keys(playable)).sort());
    await answer(s, "selectCards", { instanceIds: idsOf(s, ["tamerWithKyubimonInText"]) });
    await settle(() => s.state.players[0]!.battleArea.length === 2);
    expect(fieldIds(s)).toEqual([card, "BT17-085"]);
    expect(s.state.memory).toBe(-2);
  },
);

it("Kuzuhamon keeps its security when the player refuses the cost", async () => {
  const s = setupEngine(
    { 0: { hand: [{ card, as: "maid" }, "EX14-021"], trash: ["ST22-10"], security: securityCards } },
    { autoDeclineOptional: true },
  );
  s.state.memory = 10;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("maid").instanceId })).toEqual({ ok: true });
  await settle(() => s.state.players[0]!.battleArea.length === 1 && !s.state.pendingDecision);
  expect(fieldIds(s)).toEqual([card]);
  expect(securityIds(s)).toEqual(idsOf(s, ["top", "middle", "bottom"]));
});

it("Kuzuhamon pays its cost with nothing to play and then uses an Option from the trash", async () => {
  const s = setupEngine(
    {
      0: {
        hand: [{ card, as: "maid" }],
        trash: [{ card: "ST22-10", as: "mandala" }],
        security: securityCards,
        deck: ["BT1-013"],
      },
    },
    automatic,
  );
  s.state.memory = 10;
  await s.ready();
  const expectedSecurity = idsOf(s, ["middle", "bottom", "mandala"]);
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("maid").instanceId })).toEqual({ ok: true });
  await settle(() => securityIds(s).includes(expectedSecurity[2]!) && !s.state.pendingDecision);
  expect(fieldIds(s)).toEqual([card]);
  expect(securityIds(s)).toEqual(expectedSecurity);
  expect(s.state.players[0]!.hand.map(({ cardId }) => cardId)).toEqual(["BT1-013"]);
});

it("Kuzuhamon plays a card when it digivolves from Sakuyamon for 1", async () => {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card: "BT5-044", as: "sakuyamon" }],
        hand: [
          { card, as: "maid" },
          { card: "EX14-021", as: "renamon" },
        ],
        security: securityCards,
        deck: ["BT1-013"],
      },
    },
    automatic,
  );
  s.state.memory = 1;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("sakuyamon").permanentId,
      instanceId: s.inst("maid").instanceId,
      useAlternateCost: true,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.state.players[0]!.battleArea.length === 2 && !s.state.pendingDecision);
  expect(fieldIds(s)).toEqual([card, "EX14-021"]);
  expect(s.state.memory).toBe(0);
  expect(s.state.players[0]!.security).toHaveLength(2);
});

it("Kuzuhamon plays a blocker with Counter and shares the once per turn use with its other timings", async () => {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card, as: "maid" }],
        hand: [{ card: "EX14-022", as: "youkomon" }],
        trash: ["EX14-021"],
        security: [...securityCards, "BT1-013"],
      },
      1: { battleArea: [{ card: "BT1-024", as: "attacker" }], security: ["BT1-013"] },
    },
    { ...automatic, declinePrompts: ["Blocker"] },
  );
  await s.ready();
  s.state.turnSeat = 1;
  expect(
    s.engine.applyIntent(1, {
      type: "attack",
      attackerPermanentId: s.perm("attacker").permanentId,
      target: { kind: "player" },
    }),
  ).toEqual({ ok: true });
  await settle(() => s.events.some(({ kind }) => kind === "counterWindowOpened"));
  const opened = s.events.find((event) => event.kind === "counterWindowOpened")!;
  const counter = opened.eligibleCounters.find(({ instanceId }) => instanceId === s.perm("maid").topCard.instanceId)!;
  expect(
    s.engine.applyIntent(0, {
      type: "respondCounter",
      sourceInstanceId: counter.instanceId,
      effectKey: counter.effectKey,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.state.players[0]!.battleArea.length === 2 && !s.state.pendingDecision);
  const played = s.state.players[0]!.battleArea.length;
  const security = s.state.players[0]!.security.length;
  await advance(s.engine).fire(EffectTiming.OnPlay, s.perm("maid"));
  await settle(() => !s.state.pendingDecision);
  expect(s.state.players[0]!.battleArea).toHaveLength(played);
  expect(s.state.players[0]!.security).toHaveLength(security);
});

it("Kuzuhamon uses 1 Option per turn from the trash or under a Tamer when its owner's security is removed", async () => {
  const s = setupEngine({
    0: {
      battleArea: [
        { card, as: "maid" },
        { card: "BT17-085", as: "tamer", under: [{ card: "ST22-11", as: "underTamer" }] },
      ],
      hand: [{ card: "ST22-10", as: "inHand" }],
      trash: [
        { card: "ST22-10", as: "inTrash" },
        { card: "BT10-105", as: "plugInOnlyInName" },
      ],
      security: securityCards,
      deck: ["BT1-013"],
    },
    1: { security: ["BT1-013", "BT1-013"] },
  });
  await s.ready();
  await advance(s.engine).verb.trashFromSecurity(1, 1, { fromTop: true });
  await settle(() => s.state.players[1]!.security.length === 1);
  expect(s.decisions).toHaveLength(0);

  void advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
  await answer(s, "optional", { accept: true });
  await settle(() => s.state.pendingDecision?.kind === "selectCards");
  const { options } = s.decisions.at(-1)!.req;
  expect([...options!.candidateInstanceIds!].sort()).toEqual(idsOf(s, ["inTrash", "underTamer"]).sort());
  const usedIds = idsOf(s, ["inTrash"]);
  await answer(s, "selectCards", { instanceIds: usedIds });
  await settle(() => securityIds(s).includes(usedIds[0]!) && !s.state.pendingDecision);

  const asked = s.decisions.length;
  await advance(s.engine).verb.trashFromSecurity(0, 1, { fromTop: true });
  await settle(() => s.state.players[0]!.security.length === 2);
  expect(s.decisions).toHaveLength(asked);
});

const newLine = ["EX14-023", "EX14-022", "EX14-021"];

it.each([
  { label: "the rule names of the new line", materials: newLine },
  { label: "the original line", materials: ["BT10-039", "BT10-036", "BT10-032"] },
  { label: "materials declared in another order", materials: [...newLine].reverse() },
])("Kuzuhamon assembles for 5 less with $label and stacks Lv.5 on top", async ({ materials }) => {
  const { s, result } = await playByAssembly(card, materials, 10);
  expect(result).toEqual({ ok: true });
  await settle(() => s.state.players[0]!.battleArea[0]?.stack.length === 3 && !s.state.pendingDecision);
  expect(s.state.memory).toBe(3);
  expect(s.state.players[0]!.trash).toHaveLength(0);
  const { stack } = s.state.players[0]!.battleArea[0]!;
  expect(stack.map(({ cardId }) => getCardDefinition(cardId)!.level)).toEqual([3, 4, 5]);
});

it.each([
  { label: "2 Lv.4 cards and no Lv.5", materials: ["EX14-022", "BT10-036", "EX14-021"] },
  { label: "a Lv.5 without the name", materials: ["BT1-059", "EX14-022", "EX14-021"] },
  { label: "only 2 cards", materials: ["EX14-023", "EX14-022"] },
])("Kuzuhamon refuses Assembly with $label", async ({ materials }) => {
  const { s, result } = await playByAssembly(card, materials, 10);
  expect(result.ok).toBe(false);
  expect(s.state.memory).toBe(10);
  expect(s.state.players[0]!.battleArea).toHaveLength(0);
});
