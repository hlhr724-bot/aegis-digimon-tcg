import { afterEach, expect, it, vi } from "vitest";
import type { ServerEvent } from "@aegis/shared/protocol/events";
import type { ManualCommand } from "@aegis/shared/manual/ManualCommand";
import { GameMode } from "@aegis/shared/manual/GameMode";
import { GameState } from "@aegis/shared/schema/GameState";
import { CardColor, Phase, Zone, type Seat } from "@aegis/shared/schema/enums";
import { BOT_LEVEL_CONFIGS } from "#api/bot/levels/BOT_LEVEL_CONFIGS";
import { runBotMatch } from "#api/bot/matchHarness";
import { GameEngine } from "#api/engine/GameEngine";
import { RED_DECK } from "#api/engine/testDecks";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { settleAcrossTimers } from "#api/engine/testkit/harness";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import "#api/cards/index";

const opponentDigimon = { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 };
const scripts = [
  [{ trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }],
  [
    {
      trigger: "OnPlay",
      actions: [{ kind: "ModifyDP", target: opponentDigimon, amount: -2000, duration: "forTheTurn" }],
    },
  ],
  [{ trigger: "WhenDigivolving", actions: [{ kind: "Delete", target: opponentDigimon }] }],
  [{ trigger: "WhenAttacking", actions: [{ kind: "GainMemory", amount: 1 }] }],
];
let release: (() => void) | undefined;

afterEach(() => release?.());

function buildDeck(cardIds: string[]) {
  const customCards = cardIds.flatMap((cardId) => Array<string>(4).fill(cardId));
  return { mainDeck: [...customCards, ...RED_DECK.mainDeck.slice(customCards.length)], eggDeck: RED_DECK.eggDeck };
}

it("lets the in-process bot finish matches with scripted custom cards", async () => {
  const payload = buildCustomPayload({
    cards: scripts.map((effects, index) => ({
      effects,
      facts: {
        level: index < 2 ? 3 : 4,
        evoCosts: index < 2 ? [] : [{ color: CardColor.Red, level: 3, memoryCost: 2 }],
      },
    })),
  });
  ({ release } = loadCustomPayload(payload));
  const cardIds = payload.cards.map(({ definition }) => definition.cardId);
  const deck = buildDeck(cardIds);
  const onFailure = vi.fn<() => void>();
  const played = new Set<string>();
  for (const seed of [11, 12, 13]) {
    const result = await runBotMatch({
      seed,
      seats: [{ deck }, { deck }],
      customMatch: { builds: [payload], onFailure },
      captureEvents: true,
    });
    expect(result).toMatchObject({ errors: [], timedOut: false });
    expect(result.reason).not.toBe("stalled");
    const events = JSON.stringify(result.events);
    cardIds.filter((cardId) => events.includes(`"sourceCardId":"${cardId}"`)).forEach((cardId) => played.add(cardId));
  }
  expect(onFailure).not.toHaveBeenCalled();
  expect(played.size).toBeGreaterThan(1);
});

it("uses search workers only for the expert and master bot levels", () => {
  const searching = Object.entries(BOT_LEVEL_CONFIGS).filter(([, { searchSimulations }]) => searchSimulations > 0);
  expect(searching.map(([level]) => level)).toEqual(["expert", "master"]);
});

it("plays unscripted custom cards at a manual table", async () => {
  const payload = buildCustomPayload({ cards: Array(12).fill({ facts: { effectText: "[On Play] Draw 1." } }) });
  ({ release } = loadCustomPayload(payload));
  const deck = buildDeck(payload.cards.map(({ definition }) => definition.cardId));
  const state = new GameState();
  state.gameMode = GameMode.MANUAL.value;
  const events: ServerEvent[] = [];
  const engine: GameEngine = new GameEngine(state, {
    seed: 9,
    customMatch: { builds: [payload] },
    emit: (event) => events.push(event),
    requestDecision: (seat, { decisionId }) =>
      queueMicrotask(() =>
        engine.applyIntent(seat, {
          type: "respondDecision",
          decisionId,
          response: { kind: "chooseOption", optionIndex: 0 },
        }),
      ),
  });
  engine.seatPlayer(0, "first", { displayName: "First", deck });
  engine.seatPlayer(1, "second", { displayName: "Second", deck });
  engine.startMatch();
  await settleAcrossTimers(() => {
    engine.applyIntent(0, { type: "mulligan", keep: true });
    engine.applyIntent(1, { type: "mulligan", keep: true });
    return state.players[0]!.security.length === 5;
  });
  let sequence = 0;
  const send = (seat: Seat, command: ManualCommand) =>
    engine.applyIntent(seat, {
      type: "manual",
      requestId: `operation-${++sequence}`,
      revision: state.manual.revision,
      command,
    });
  const seat = state.turnSeat;
  if (state.manual.turnPhase === Phase.Breeding) {
    expect(send(seat, { action: "breeding", choice: "skip" }).ok).toBe(true);
  }
  const custom = state.players[seat]!.hand.find(({ cardId }) => cardId.startsWith("CC"))!;
  expect(
    send(seat, {
      action: "move",
      from: { zone: Zone.Hand, instanceId: custom.instanceId },
      to: { zone: Zone.BattleArea },
      wholePile: false,
    }).ok,
  ).toBe(true);
  expect(state.players[seat]!.battleArea.at(-1)!.topCard.cardId).toBe(custom.cardId);
  expect(engine.customMatch?.failure).toBeUndefined();
  expect(events.some(({ kind }) => kind === "actionRejected")).toBe(false);
});
