import type { DecisionRequest } from "@aegis/shared/protocol/events";
import type { Intent } from "@aegis/shared/protocol/intents";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { Phase, type Seat } from "@aegis/shared/schema/enums";
import { expect, it, onTestFinished } from "vitest";
import { RED_DECK } from "#api/engine/testDecks";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import { comparableState } from "#api/replays/inputs/roomMatch.fixture";
import { runReplay } from "#api/replays/inputs/run";
import { REPLAY_FORMAT, type ReplayRecord } from "#api/replays/inputs/types";

const byHandEffect = {
  trigger: "OnPlay",
  description: "[On Play] Trade places with the moon.",
  actions: [{ kind: "ResolveByHand" }],
};
const steps = ["Draw 1 card", "Suspend 1 card", "Gain 1 memory", "Done"];

it("replays every step of a sentence resolved by hand to the same state", async () => {
  const payload = buildCustomPayload({ cards: Array(8).fill({ effects: [byHandEffect] }) });
  onTestFinished(loadCustomPayload(payload).release);
  const customCards = payload.cards.flatMap(({ definition }) => Array<string>(4).fill(definition.cardId));
  const deck = { ...RED_DECK, mainDeck: [...customCards, ...RED_DECK.mainDeck.slice(customCards.length)] };
  const customBuild = formatCustomBuildReference(payload);
  const deckRules = { customBuild };
  const record: ReplayRecord = {
    format: REPLAY_FORMAT,
    matchId: "by-hand",
    seed: 7,
    rules: { deckFormat: "standard", unlimited: false, betaBattle: false, customBuild },
    seats: [{ deck }, { deck }],
    inputs: [
      { kind: "seat", seat: 0, deck, deckRules, stateVersion: 0 },
      { kind: "seat", seat: 1, deck, deckRules, stateVersion: 0 },
      { kind: "startMatch", stateVersion: 0 },
    ],
  };
  let request: DecisionRequest | undefined;
  const live = await runReplay(record, { onDecision: (decision) => (request = decision) });
  const { state } = live;

  async function send(seat: Seat, intent: Intent): Promise<void> {
    const { stateVersion } = state;
    const { ok } = await live.applyIntent(seat, intent);
    expect(ok).toBe(true);
    record.inputs.push({ kind: "intent", seat, intent, ok, stateVersion });
  }

  await send(state.pendingDecision!.seat, { type: "mulligan", keep: true });
  await send(state.pendingDecision!.seat, { type: "mulligan", keep: true });
  const seat = state.turnSeat;
  if (state.phase === Phase.Breeding) {
    await send(seat, { type: "endPhase" });
  }
  const { instanceId } = state.players[seat]!.hand.find(({ cardId }) => customCards.includes(cardId))!;
  await send(seat, { type: "playCard", instanceId });
  const answered: string[] = [];
  while (state.pendingDecision !== undefined) {
    const { decisionId, options, kind } = request!;
    if (kind === "chooseOption") {
      const step = steps[answered.length]!;
      answered.push(step);
      const optionIndex = options!.choices!.indexOf(step);
      await send(seat, { type: "respondDecision", decisionId, response: { kind, optionIndex } });
    } else {
      const response = { kind: "chooseTargets" as const, instanceIds: options!.candidateInstanceIds!.slice(0, 1) };
      await send(seat, { type: "respondDecision", decisionId, response });
    }
  }
  expect(answered).toEqual(steps);
  expect(state.players[seat]!.battleArea[0]!.isSuspended).toBe(true);

  const replay = await runReplay(JSON.parse(JSON.stringify(record)) as ReplayRecord);
  expect(replay.divergences).toEqual([]);
  expect(comparableState(replay.state)).toEqual(comparableState(state));
});
