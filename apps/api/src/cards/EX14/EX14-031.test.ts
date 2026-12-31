import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { advance } from "#api/engine/testkit/advance";
import { finishTurnLoop } from "#api/engine/testkit/finishTurnLoop";
import { type EngineSetup, setupEngine, settle } from "#api/engine/testkit/harness";
import { observe } from "#api/engine/testkit/observe";
import "#api/cards/index";

const card = "EX14-031";
const automatic = { autoAcceptOptional: true, autoSelectCards: true };

async function answer(s: EngineSetup, kind: string, response: object) {
  await settle(() => s.state.pendingDecision?.kind === kind);
  const { decisionId } = s.state.pendingDecision!;
  expect(
    s.engine.applyIntent(0, { type: "respondDecision", decisionId, response: { kind, ...response } } as never),
  ).toEqual({ ok: true });
  await settle(() => s.state.pendingDecision?.decisionId !== decisionId);
}

async function stackByEffect(s: EngineSetup, host: string, placed: string) {
  const { verb } = advance(s.engine);
  verb.enterEffectResolution(0, ["Digimon"]);
  const placing = verb.placeUnder(s.perm(host).permanentId, [s.inst(placed).instanceId]);
  await settle(() => s.perm(host).stack.some(({ instanceId }) => instanceId === s.inst(placed).instanceId));
  verb.leaveEffectResolution();
  return placing;
}

const getCandidates = (s: EngineSetup) => [...s.decisions.at(-1)!.req.options!.candidateInstanceIds!].sort();
const getPermanentIds = (s: EngineSetup, names: string[]) => names.map((name) => s.perm(name).permanentId).sort();

it("Lillymon matches the printed identity", () => {
  expect(getCardDefinition(card)).toMatchObject({
    nameEn: "Lillymon",
    nameJp: "リリモン",
    colors: ["Green", "Red"],
    kinds: ["Digimon"],
    level: 5,
    playCost: 7,
    dp: 7000,
    forms: ["Ultimate"],
    attributes: ["Data"],
    types: ["Fairy", "CS"],
    rarity: "U",
  });
});

it.each([
  { base: "BT22-048", alternate: true, cost: 3 },
  { base: "BT22-056", alternate: true, cost: 3 },
  { base: "BT22-048", alternate: false, cost: 4 },
  { base: "BT1-014", alternate: true, cost: 4 },
  { base: "BT22-056", alternate: false, cost: 3 },
  { base: "BT2-056", alternate: true, cost: undefined },
  { base: "BT22-044", alternate: true, cost: undefined },
  { base: "BT22-051", alternate: true, cost: undefined },
])("Lillymon digivolves from $base for $cost (alternate=$alternate)", async ({ base, alternate, cost }) => {
  const s = setupEngine({
    0: { battleArea: [{ card: base, as: "base" }], hand: [{ card, as: "lillymon" }], deck: ["BT1-009"] },
  });
  s.state.memory = 5;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("base").permanentId,
      instanceId: s.inst("lillymon").instanceId,
      useAlternateCost: alternate,
    }).ok,
  ).toBe(cost !== undefined);
  await settle();
  expect(s.state.memory).toBe(5 - (cost ?? 0));
  expect(s.perm("base").topCard.cardId).toBe(cost === undefined ? base : card);
});

it("Lillymon suspends one card, then locks a different one until the opponent's turn ends", async () => {
  const s = setupEngine({
    0: {
      battleArea: [{ card: "BT22-048", as: "base" }],
      hand: [{ card, as: "lillymon" }],
      deck: ["BT1-009", "BT1-009", "BT1-009", "BT1-009"],
      security: 3,
    },
    1: {
      battleArea: [
        { card: "BT1-009", as: "suspended" },
        { card: "BT1-020", as: "locked", suspended: true },
        { card: "BT1-087", as: "tamer" },
      ],
      deck: ["BT1-009", "BT1-009", "BT1-009", "BT1-009"],
      security: 3,
    },
  });
  s.state.memory = 5;
  const flow = advance(s.engine);
  const loop = s.engine.startTurnLoop();
  try {
    await flow.waitForMainPhase(0);
    expect(
      s.engine.applyIntent(0, {
        type: "digivolve",
        permanentId: s.perm("base").permanentId,
        instanceId: s.inst("lillymon").instanceId,
        useAlternateCost: true,
      }),
    ).toEqual({ ok: true });
    await settle(() => s.state.pendingDecision?.kind === "chooseTargets");
    const everyOpponentCard = getPermanentIds(s, ["suspended", "locked", "tamer"]);
    expect(everyOpponentCard).toEqual(expect.arrayContaining(getCandidates(s)));
    expect(getCandidates(s)).toEqual(expect.arrayContaining(getPermanentIds(s, ["suspended", "tamer"])));
    expect(s.decisions.at(-1)!.req.options).toMatchObject({ min: 1, max: 1 });
    await answer(s, "chooseTargets", { instanceIds: getPermanentIds(s, ["suspended"]) });
    expect(s.perm("suspended").isSuspended).toBe(true);
    await settle(() => s.state.pendingDecision?.kind === "chooseTargets");
    expect(getCandidates(s)).toEqual(everyOpponentCard);
    await answer(s, "chooseTargets", { instanceIds: getPermanentIds(s, ["locked"]) });
    await settle(() => s.state.pendingDecision === undefined);

    flow.endMainPhaseIfOpen(0);
    await flow.waitForMainPhase(1);
    expect(s.perm("suspended").isSuspended).toBe(false);
    expect(s.perm("locked").isSuspended).toBe(true);
    flow.endMainPhaseIfOpen(1);
    await flow.waitForMainPhase(0);
    expect(observe(s.engine).isRestricted(s.perm("locked"), "unsuspend")).toBe(false);
    flow.endMainPhaseIfOpen(0);
    await flow.waitForMainPhase(1);
    expect(s.perm("locked").isSuspended).toBe(false);
  } finally {
    await finishTurnLoop({ setup: s, loop });
  }
});

it("playing Lillymon can suspend and lock a Tamer", async () => {
  const s = setupEngine(
    { 0: { hand: [{ card, as: "lillymon" }] }, 1: { battleArea: [{ card: "BT1-087", as: "tamer" }] } },
    automatic,
  );
  s.state.memory = 7;
  await s.ready();
  expect(s.engine.applyIntent(0, { type: "playCard", instanceId: s.inst("lillymon").instanceId })).toEqual({
    ok: true,
  });
  await settle(() => observe(s.engine).isRestricted(s.perm("tamer"), "unsuspend"));
  expect(s.state.memory).toBe(0);
  expect(s.perm("tamer").isSuspended).toBe(true);
});

it.each([0, 1] as const)(
  "Lillymon digivolves for free into a CS Digimon from the hand when an effect stacks a CS Digimon (turn of seat %s)",
  async (turnSeat) => {
    const s = setupEngine({
      0: {
        battleArea: [{ card, as: "lillymon" }],
        hand: [
          { card: "BT22-044", as: "placed" },
          { card: "EX14-034", as: "rosemon" },
          { card: "BT23-046", as: "otherRosemon" },
          { card: "BT1-080", as: "withoutTrait" },
          { card: "BT22-051", as: "sameLevel" },
          { card: "BT22-083", as: "tamer" },
        ],
        deck: ["BT1-009"],
      },
    });
    s.state.memory = 1;
    s.state.turnSeat = turnSeat;
    await s.ready();
    void stackByEffect(s, "lillymon", "placed");
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    expect(getCandidates(s)).toEqual(["rosemon", "otherRosemon"].map((name) => s.inst(name).instanceId).sort());
    await answer(s, "selectCards", { instanceIds: [s.inst("rosemon").instanceId] });
    await settle(() => s.perm("lillymon").topCard.cardId === "EX14-034");
    expect(s.perm("lillymon").stack.map(({ cardId }) => cardId)).toEqual(["BT22-044", card]);
    expect(s.state.memory).toBe(1);
  },
);

it("Lillymon may refuse to digivolve", async () => {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card, as: "lillymon" }],
        hand: [
          { card: "BT22-044", as: "placed" },
          { card: "EX14-034", as: "rosemon" },
        ],
      },
    },
    { autoDeclineOptional: true },
  );
  await s.ready();
  await stackByEffect(s, "lillymon", "placed");
  await settle(() => s.decisions.length === 1 && s.state.pendingDecision === undefined);
  expect(s.perm("lillymon").topCard.cardId).toBe(card);
  expect(s.state.players[0]!.hand.map(({ cardId }) => cardId)).toEqual(["EX14-034"]);
});

it.each([
  { label: "a Digimon without the CS trait", placed: "BT1-009" },
  { label: "a CS Tamer", placed: "BT22-083" },
])("Lillymon ignores an effect that stacks $label", async ({ placed }) => {
  const s = setupEngine({
    0: {
      battleArea: [{ card, as: "lillymon" }],
      hand: [
        { card: placed, as: "placed" },
        { card: "EX14-034", as: "rosemon" },
      ],
    },
  });
  await s.ready();
  await stackByEffect(s, "lillymon", "placed");
  await settle();
  expect(s.decisions).toHaveLength(0);
  expect(s.perm("lillymon").stack.map(({ cardId }) => cardId)).toEqual([placed]);
});

it("Lillymon ignores a CS card stacked without an effect", async () => {
  const s = setupEngine({
    0: {
      battleArea: [{ card, as: "lillymon" }],
      hand: [
        { card: "BT22-044", as: "placed" },
        { card: "EX14-034", as: "rosemon" },
      ],
    },
  });
  await s.ready();
  await advance(s.engine).verb.placeUnder(s.perm("lillymon").permanentId, [s.inst("placed").instanceId]);
  await settle();
  expect(s.decisions).toHaveLength(0);
  expect(s.perm("lillymon").stack.map(({ cardId }) => cardId)).toEqual(["BT22-044"]);
});

it("Lillymon ignores CS cards stacked under another Digimon and its own normal digivolution", async () => {
  const s = setupEngine({
    0: {
      battleArea: [
        { card: "BT22-048", as: "base" },
        { card: "BT22-051", as: "ally" },
      ],
      hand: [
        { card, as: "lillymon" },
        { card: "BT22-044", as: "placed" },
        { card: "EX14-034", as: "rosemon" },
      ],
      deck: ["BT1-009"],
    },
  });
  s.state.memory = 5;
  await s.ready();
  expect(
    s.engine.applyIntent(0, {
      type: "digivolve",
      permanentId: s.perm("base").permanentId,
      instanceId: s.inst("lillymon").instanceId,
      useAlternateCost: true,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("base").topCard.cardId === card);
  await stackByEffect(s, "ally", "placed");
  await settle();
  expect(s.decisions).toHaveLength(0);
  expect(s.perm("base").topCard.cardId).toBe(card);
});

it("Lillymon digivolves by its own effect only once per turn after returning to the top of its stack", async () => {
  const s = setupEngine(
    {
      0: {
        battleArea: [{ card, as: "lillymon" }],
        hand: [
          { card: "BT22-044", as: "palmon" },
          { card: "BT23-046", as: "rosemon" },
          { card: "BT23-046", as: "spare" },
        ],
        deck: ["BT1-009", "BT1-009", "BT1-009"],
      },
    },
    automatic,
  );
  await s.ready();
  await stackByEffect(s, "lillymon", "palmon");
  await settle(() => s.perm("lillymon").topCard.cardId === "BT23-046" && s.state.pendingDecision === undefined);
  const [placeTopUnder] = observe(s.engine).activatableEffects(s.perm("lillymon"));
  expect(
    s.engine.applyIntent(0, {
      type: "activateEffect",
      sourceInstanceId: s.inst("palmon").instanceId,
      effectKey: placeTopUnder!.effectKey,
    }),
  ).toEqual({ ok: true });
  await settle(() => s.perm("lillymon").topCard.cardId === card);
  await settle();
  expect(s.perm("lillymon").stack.map(({ cardId }) => cardId)).toEqual(["BT23-046", "BT22-044"]);
  expect(s.state.players[0]!.hand.filter(({ cardId }) => cardId === "BT23-046")).toHaveLength(1);
});

it.each([
  { host: "BT23-046", engages: true },
  { host: "BT1-080", engages: false },
])("the inherited Engage attacks at the end of your turn on $host: $engages", async ({ host, engages }) => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: host, as: "host", under: [card] }], deck: ["BT1-009"] },
      1: { security: ["BT1-009", "BT1-009"], deck: ["BT1-009"] },
    },
    automatic,
  );
  await s.ready();
  const flow = advance(s.engine);
  const turn = s.engine.runOneTurn();
  await flow.waitForMainPhase(0);
  expect(observe(s.engine).hasKeyword(s.perm("host"), "Engage")).toBe(engages);
  flow.endMainPhaseIfOpen(0);
  await turn;
  expect(s.state.players[1]!.security).toHaveLength(engages ? 1 : 2);
  expect(s.perm("host").isSuspended).toBe(engages);
});

it("the inherited Engage may be refused and is off during the opponent's turn", async () => {
  const s = setupEngine(
    {
      0: { battleArea: [{ card: "BT23-046", as: "host", under: [card] }], deck: ["BT1-009"] },
      1: { security: ["BT1-009", "BT1-009"], deck: ["BT1-009"] },
    },
    { autoDeclineOptional: true },
  );
  await s.ready();
  const flow = advance(s.engine);
  const turn = s.engine.runOneTurn();
  await flow.waitForMainPhase(0);
  flow.endMainPhaseIfOpen(0);
  await turn;
  expect(s.state.players[1]!.security).toHaveLength(2);
  s.state.turnSeat = 1;
  await s.ready();
  expect(observe(s.engine).hasKeyword(s.perm("host"), "Engage")).toBe(false);
});
