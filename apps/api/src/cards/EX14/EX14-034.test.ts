import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { EffectTiming } from "@aegis/shared/schema/enums";
import { advance } from "#api/engine/testkit/advance";
import { type EngineSetup, setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

const card = "EX14-034";
const lillymon = "EX14-031";
const opponentBoard = [
  { card: "BT1-009", as: "lowest" },
  { card: "BT1-020", as: "middle" },
  { card: "BT1-087", as: "tamer" },
];

async function answer(s: EngineSetup, kind: string, response: object) {
  await settle(() => s.state.pendingDecision?.kind === kind);
  const { decisionId } = s.state.pendingDecision!;
  expect(
    s.engine.applyIntent(0, { type: "respondDecision", decisionId, response: { kind, ...response } } as never),
  ).toEqual({ ok: true });
  await settle(() => s.state.pendingDecision?.decisionId !== decisionId);
}

async function expectTargets(s: EngineSetup, names: string[]) {
  await settle(() => s.state.pendingDecision?.kind === "chooseTargets");
  expect([...s.decisions.at(-1)!.req.options!.candidateInstanceIds!].sort()).toEqual(
    names.map((name) => s.perm(name).permanentId).sort(),
  );
}

async function chooseTarget(s: EngineSetup, name?: string) {
  await answer(s, "chooseTargets", { instanceIds: name === undefined ? [] : [s.perm(name).permanentId] });
}

const getOpponentField = (s: EngineSetup) => s.state.players[1]!.battleArea.map(({ topCard }) => topCard.cardId);
const getStack = (s: EngineSetup, name: string) => s.perm(name).stack.map(({ cardId }) => cardId);

it("Rosemon matches the printed identity", () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Rosemon",
    nameJp: "ロゼモン",
    colors: ["Green", "Red"],
    kinds: ["Digimon"],
    level: 6,
    playCost: 12,
    dp: 12000,
    forms: ["Mega"],
    attributes: ["Data"],
    types: ["Fairy", "CS"],
    rarity: "R",
  });
});

it.each([
  { base: lillymon, alternate: true, cost: 3 },
  { base: "BT26-054", alternate: true, cost: 3 },
  { base: lillymon, alternate: false, cost: 4 },
  { base: "BT1-020", alternate: true, cost: 4 },
  { base: "BT26-054", alternate: false, cost: 3 },
  { base: "BT2-060", alternate: true, cost: undefined },
  { base: "BT22-048", alternate: true, cost: undefined },
])("Rosemon digivolves from $base for $cost (alternate=$alternate)", async ({ base, alternate, cost }) => {
  const s = setupEngine({
    0: { battleArea: [{ card: base, as: "base" }], hand: [{ card, as: "rosemon" }], deck: ["BT1-009"] },
  });
  s.state.memory = 5;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("base").permanentId,
      instanceId: s.inst("rosemon").instanceId,
      useAlternateCost: alternate,
    }).ok,
  ).toBe(cost !== undefined);
  await settle();
  expect(s.state.memory).toBe(5 - (cost ?? 0));
  expect(s.perm("base").topCard.cardId).toBe(cost === undefined ? base : card);
});

it.each([
  { suspends: "tamer", deletes: "lowest", remaining: ["BT1-020", "BT1-087"] },
  { suspends: undefined, deletes: "lowest", remaining: ["BT1-020", "BT1-087"] },
  { suspends: "tamer", deletes: undefined, remaining: ["BT1-009", "BT1-020", "BT1-087"] },
])(
  "playing Rosemon suspends $suspends and deletes $deletes, each by choice",
  async ({ suspends, deletes, remaining }) => {
    const s = setupEngine({ 0: { hand: [{ card, as: "rosemon" }] }, 1: { battleArea: opponentBoard } });
    s.state.memory = 10;
    await s.ready();
    expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("rosemon").instanceId })).toEqual({
      ok: true,
    });
    await expectTargets(s, ["lowest", "middle", "tamer"]);
    await chooseTarget(s, suspends);
    await expectTargets(s, ["lowest"]);
    await chooseTarget(s, deletes);
    await settle(() => s.state.pendingDecision === undefined);
    expect(getOpponentField(s)).toEqual(remaining);
    expect(s.perm("tamer").isSuspended).toBe(suspends === "tamer");
    expect(s.state.memory).toBe(-2);
  },
);

it("Rosemon chooses one of the Digimon tied for the lowest DP", async () => {
  const s = setupEngine({
    0: { battleArea: [{ card, as: "rosemon" }] },
    1: {
      battleArea: [
        { card: "BT1-009", as: "first" },
        { card: "BT1-064", as: "second" },
        { card: "BT1-020", as: "higher" },
      ],
    },
  });
  await s.ready();
  void advance(s.engine).fire(EffectTiming.OnPlay, s.perm("rosemon"));
  await chooseTarget(s);
  await expectTargets(s, ["first", "second"]);
  await chooseTarget(s, "second");
  await settle(() => s.state.pendingDecision === undefined);
  expect(getOpponentField(s)).toEqual(["BT1-009", "BT1-020"]);
});

it("Rosemon's Counter deletes the attacker and uses the shared once per turn", async () => {
  const s = setupEngine({
    0: { battleArea: [{ card, as: "rosemon" }], security: ["BT1-009"] },
    1: {
      battleArea: [
        { card: "BT1-009", as: "attacker" },
        { card: "BT1-020", as: "other" },
      ],
    },
  });
  s.state.turnSeat = 1;
  await s.ready();
  expect(
    s.engine.applyIntent(1, {
      type: "attack",
      attackerPermanentId: s.perm("attacker").permanentId,
      target: { kind: "player" },
    }),
  ).toEqual({ ok: true });
  await settle(() => s.events.some(({ kind }) => kind === "counterWindowOpened"));
  const opened = s.events.find((event) => event.kind === "counterWindowOpened")!;
  const counter = opened.eligibleCounters.find(
    ({ instanceId }) => instanceId === s.perm("rosemon").topCard.instanceId,
  )!;
  expect(
    s.engine.applyIntent(0, {
      type: "respondCounter",
      sourceInstanceId: counter.instanceId,
      effectKey: counter.effectKey,
    }),
  ).toEqual({ ok: true });
  await chooseTarget(s);
  await expectTargets(s, ["attacker"]);
  await chooseTarget(s, "attacker");
  await settle(() => getOpponentField(s).length === 1 && s.state.pendingDecision === undefined);
  expect(s.state.players[0]!.security).toHaveLength(1);

  const decisions = s.decisions.length;
  await advance(s.engine).fire(EffectTiming.OnPlay, s.perm("rosemon"));
  await settle();
  expect(s.decisions).toHaveLength(decisions);
  expect(getOpponentField(s)).toEqual(["BT1-020"]);
});

it.each([
  { returned: "lowest", field: ["BT1-020", "BT1-020", "BT1-087"], deckBottom: "BT1-009" },
  { returned: "alreadySuspended", field: ["BT1-009", "BT1-020", "BT1-087"], deckBottom: "BT1-020" },
  { returned: undefined, field: ["BT1-009", "BT1-020", "BT1-020", "BT1-087"], deckBottom: "BT1-010" },
])(
  "Rosemon goes under its own stack, then may return a suspended card: $returned",
  async ({ returned, field, deckBottom }) => {
    const s = setupEngine({
      0: { battleArea: [{ card, as: "host", under: ["BT22-044", "BT22-051"] }] },
      1: {
        battleArea: [
          { card: "BT1-009", as: "lowest" },
          { card: "BT1-020", as: "alreadySuspended", suspended: true },
          { card: "BT1-020", as: "active" },
          { card: "BT1-087", as: "tamer" },
        ],
        deck: ["BT1-011", "BT1-010"],
      },
    });
    await s.ready();
    void advance(s.engine).verb.suspend([s.perm("lowest").permanentId]);
    await answer(s, "optional", { accept: true });
    expect(s.perm("host").topCard.cardId).toBe("BT22-051");
    expect(getStack(s, "host")).toEqual([card, "BT22-044"]);
    await expectTargets(s, ["lowest", "alreadySuspended"]);
    await chooseTarget(s, returned);
    await settle(() => s.state.pendingDecision === undefined);
    expect(getOpponentField(s)).toEqual(field);
    expect(s.state.players[1]!.deck.at(-1)!.cardId).toBe(deckBottom);
  },
);

it("Rosemon can return a suspended Tamer, on the opponent's turn too", async () => {
  const s = setupEngine({
    0: { battleArea: [{ card, as: "host", under: ["BT22-051"] }] },
    1: { battleArea: [{ card: "BT1-087", as: "tamer" }], deck: ["BT1-010"] },
  });
  s.state.turnSeat = 1;
  await s.ready();
  void advance(s.engine).verb.suspend([s.perm("tamer").permanentId]);
  await answer(s, "optional", { accept: true });
  await chooseTarget(s, "tamer");
  await settle(() => s.state.pendingDecision === undefined);
  expect(getOpponentField(s)).toEqual([]);
  expect(s.state.players[1]!.deck.map(({ cardId }) => cardId)).toEqual(["BT1-010", "BT1-087"]);
});

it("Rosemon asks once per suspension event, has no turn limit, and may keep its stack", async () => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card, as: "host", under: ["BT22-051"] }] },
      1: { battleArea: opponentBoard },
    },
    { autoDeclineOptional: true },
  );
  await s.ready();
  const { verb } = advance(s.engine);
  await verb.suspend([s.perm("lowest").permanentId, s.perm("middle").permanentId]);
  await settle(() => s.decisions.length === 1 && s.state.pendingDecision === undefined);
  await verb.suspend([s.perm("tamer").permanentId]);
  await settle(() => s.decisions.length === 2 && s.state.pendingDecision === undefined);
  expect(s.perm("host").topCard.cardId).toBe(card);
  expect(getOpponentField(s)).toHaveLength(3);
});

it.each([
  { label: "its own side suspends", under: ["BT22-051"], suspends: "ally" },
  { label: "it has no digivolution cards", under: [], suspends: "lowest" },
])("Rosemon does not ask to pay when $label", async ({ under, suspends }) => {
  const s = setupEngine({
    0: {
      battleArea: [
        { card, as: "host", under },
        { card: "BT1-009", as: "ally" },
      ],
    },
    1: { battleArea: opponentBoard },
  });
  await s.ready();
  await advance(s.engine).verb.suspend([s.perm(suspends).permanentId]);
  await settle();
  expect(s.decisions).toHaveLength(0);
  expect(s.perm("host").topCard.cardId).toBe(card);
});

it("Rosemon returns to Lillymon, which digivolves for free into a second Rosemon that acts again", async () => {
  const s = setupEngine({
    0: {
      battleArea: [{ card: lillymon, as: "host", under: ["BT22-044", "BT22-048"] }],
      hand: [
        { card, as: "first" },
        { card, as: "second" },
      ],
      deck: ["BT1-009", "BT1-009", "BT1-009"],
    },
    1: { battleArea: [...opponentBoard, { card: "BT1-025", as: "highest" }], deck: ["BT1-010"] },
  });
  s.state.memory = 3;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("host").permanentId,
      instanceId: s.inst("first").instanceId,
      useAlternateCost: true,
    }),
  ).toEqual({ ok: true });
  await chooseTarget(s, "highest");
  await chooseTarget(s, "lowest");
  await answer(s, "optional", { accept: true });
  await expectTargets(s, ["highest"]);
  await chooseTarget(s, "highest");
  await answer(s, "selectCards", { instanceIds: [s.inst("second").instanceId] });
  await expectTargets(s, ["middle", "tamer"]);
  await chooseTarget(s, "middle");
  await expectTargets(s, ["middle"]);
  await chooseTarget(s, "middle");
  await answer(s, "optional", { accept: true });
  await settle(() => s.state.pendingDecision === undefined);
  expect(s.perm("host").topCard.cardId).toBe(lillymon);
  expect(getStack(s, "host")).toEqual([card, card, "BT22-044", "BT22-048"]);
  expect(getOpponentField(s)).toEqual(["BT1-087"]);
  expect(s.state.players[1]!.deck.map(({ cardId }) => cardId)).toEqual(["BT1-010", "BT1-025"]);
  expect(s.state.memory).toBe(0);
});
