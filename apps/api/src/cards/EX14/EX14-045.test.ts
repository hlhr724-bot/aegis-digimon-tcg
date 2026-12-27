import { expect, it } from "vitest";
import { advance } from "#api/engine/testkit/advance";
import { setupEngine, settle } from "#api/engine/testkit/harness";
import "#api/cards/index";

const tamer = "BT1-085";
const option = "BT1-090";
const digimon = "BT1-009";

type Setup = { entry: "play" | "digivolve"; opponentHand: string[]; declineCost?: boolean };

async function enterBoogiemon({ entry, opponentHand, declineCost = false }: Setup) {
  const s = setupEngine(
    {
      0: {
        battleArea: entry === "digivolve" ? [{ card: "EX14-038", as: "base" }] : [],
        hand: [
          { card: "EX14-045", as: "boogiemon" },
          { card: digimon, as: "cost" },
        ],
        deck: Array<string>(6).fill("BT1-010"),
      },
      1: { hand: opponentHand },
    },
    declineCost ? { autoDeclineOptional: true } : { autoAcceptOptional: true },
  );
  s.state.memory = 6;
  await s.ready();
  const instanceId = s.inst("boogiemon").instanceId;
  expect(
    s.engine.applyIntent(
      0,
      entry === "play"
        ? { type: "playCard", instanceId }
        : { type: "digivolve", permanentId: s.perm("base").permanentId, instanceId },
    ),
  ).toEqual({ ok: true });
  if (entry === "digivolve" && !declineCost) {
    await settle(() => s.state.pendingDecision?.kind === "selectCards");
    s.engine.applyIntent(0, {
      type: "respondDecision",
      decisionId: s.state.pendingDecision!.decisionId,
      response: { kind: "selectCards", instanceIds: [s.inst("cost").instanceId] },
    });
  }
  return s;
}

const entries = [
  { entry: "play", memoryAfterCost: 2, digivolveDraw: 0 },
  { entry: "digivolve", memoryAfterCost: 4, digivolveDraw: 1 },
] as const;

it.each(entries.flatMap((entry) => [tamer, option].map((discard) => ({ ...entry, discard }))))(
  "Boogiemon on $entry lets the opponent trash $discard to deny the memory, then draws 1",
  async ({ entry, memoryAfterCost, digivolveDraw, discard }) => {
    const s = await enterBoogiemon({ entry, opponentHand: [digimon, discard] });
    await settle(() => s.state.pendingDecision?.seat === 1);
    const { decisionId, payloadJson } = s.state.pendingDecision!;
    const discardId = s.state.players[1]!.hand[1]!.instanceId;
    expect(JSON.parse(payloadJson)).toMatchObject({ candidateInstanceIds: [discardId], min: 0, max: 1 });
    expect(s.state.players[0]!.trash.map(({ instanceId }) => instanceId)).toEqual([s.inst("cost").instanceId]);
    s.engine.applyIntent(1, {
      type: "respondDecision",
      decisionId,
      response: { kind: "selectCards", instanceIds: [discardId] },
    });
    await settle(() => s.state.pendingDecision === undefined && s.state.players[0]!.hand.length === 1 + digivolveDraw);
    expect(s.state.players[1]!.trash.map(({ cardId }) => cardId)).toEqual([discard]);
    expect(s.state.memory).toBe(memoryAfterCost);
  },
);

it.each(entries)(
  "Boogiemon on $entry gains 1 memory when the opponent refuses to trash",
  async ({ entry, memoryAfterCost, digivolveDraw }) => {
    const s = await enterBoogiemon({ entry, opponentHand: [tamer] });
    await settle(() => s.state.pendingDecision?.seat === 1);
    s.engine.applyIntent(1, {
      type: "respondDecision",
      decisionId: s.state.pendingDecision!.decisionId,
      response: { kind: "selectCards", instanceIds: [] },
    });
    await settle(() => s.state.pendingDecision === undefined && s.state.memory === memoryAfterCost + 1);
    expect(s.state.players[1]!.hand).toHaveLength(1);
    expect(s.state.players[0]!.hand).toHaveLength(digivolveDraw);
  },
);

it.each([{ opponentHand: [digimon] }, { opponentHand: [] }])(
  "Boogiemon gains 1 memory without asking when the opponent has no Tamer or Option card ($opponentHand)",
  async ({ opponentHand }) => {
    const s = await enterBoogiemon({ entry: "play", opponentHand });
    await settle(() => s.state.memory === 3);
    expect(s.decisions.filter(({ seat }) => seat === 1)).toHaveLength(0);
    expect(s.state.players[1]!.hand).toHaveLength(opponentHand.length);
    expect(s.state.players[0]!.trash).toHaveLength(1);
  },
);

it("Boogiemon does nothing when its controller refuses to trash a card", async () => {
  const s = await enterBoogiemon({ entry: "play", opponentHand: [tamer], declineCost: true });
  await settle(() => s.state.players[0]!.battleArea.length === 1 && s.state.pendingDecision === undefined);
  expect(s.state.memory).toBe(2);
  expect(s.state.players[0]!.hand).toHaveLength(1);
  expect(s.state.players[1]!.hand).toHaveLength(1);
  expect(s.decisions.filter(({ seat }) => seat === 1)).toHaveLength(0);
});

it.each([0, 1] as const)(
  "Boogiemon draws once per turn for opposing discards during seat %s's turn",
  async (turnSeat) => {
    const s = setupEngine({
      0: {
        battleArea: ["EX14-045"],
        hand: [{ card: digimon, as: "own" }],
        deck: Array<string>(4).fill("BT1-010"),
      },
      1: {
        hand: [
          { card: digimon, as: "first" },
          { card: digimon, as: "second" },
        ],
      },
    });
    s.state.turnSeat = turnSeat;
    await s.ready();
    for (const { discard, deckLeft } of [
      { discard: "own", deckLeft: 4 },
      { discard: "first", deckLeft: 3 },
      { discard: "second", deckLeft: 3 },
    ]) {
      await advance(s.engine).verb.trash([s.inst(discard).instanceId]);
      await settle(() => s.state.pendingDecision === undefined);
      expect(s.state.players[0]!.deck).toHaveLength(deckLeft);
    }
  },
);
