import { afterAll, beforeAll, expect, it } from "vitest";
import { MATCHUP_GAME_COUNTS } from "@aegis/shared/deckSimulation/MATCHUP_GAME_COUNTS";
import { GameRulesPolicy } from "@aegis/shared/sealed/GameRulesPolicy";
import { GameState } from "@aegis/shared/schema/GameState";
import { GameMode } from "@aegis/shared/manual/GameMode";
import { parseMatchupRequest } from "#api/deckSimulation/parseMatchupRequest";
import { validateDecklist } from "#api/engine/deckValidation";
import { GameEngine } from "#api/engine/GameEngine";
import { RED_DECK } from "#api/engine/testDecks";
import { buildCustomPayload } from "#api/engine/testkit/buildCustomPayload";
import { loadCustomPayload } from "#api/engine/testkit/loadCustomPayload";
import { validateCompetitiveDeck } from "#api/tournaments/participants/deckLegality";
import "#api/cards/index";

const effects = [{ trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }];
const payload = buildCustomPayload({
  cards: [{ effects }, { facts: { effectText: "[On Play] Draw 1." } }, {}, { facts: { maxCountInDeck: 50 } }],
});
const otherPayload = buildCustomPayload({ build: 2, cards: [{ effects }] });
const [scriptedId, manualId, vanillaId, raisedLimitId] = payload.cards.map(({ definition }) => definition.cardId);
const buildDeck = (cardId: string, copies = 4) => ({
  mainDeck: [...Array<string>(copies).fill(cardId), ...RED_DECK.mainDeck.slice(copies)],
  eggDeck: RED_DECK.eggDeck,
});
const releases: (() => void)[] = [];

beforeAll(() => {
  releases.push(loadCustomPayload(payload).release, loadCustomPayload(otherPayload).release);
});
afterAll(() => {
  releases.forEach((release) => release());
});

type SeatParams = { isManual?: boolean; isCustom?: boolean; cardId: string };

function seatDeck({ isManual = false, isCustom = true, cardId }: SeatParams): () => void {
  const state = new GameState();
  if (isManual) {
    state.gameMode = GameMode.MANUAL.value;
  }
  const engine = new GameEngine(state, {
    seed: 1,
    emit: () => {},
    requestDecision: () => {},
    ...(isCustom && { customMatch: { builds: [payload] } }),
  });
  return () => engine.seatPlayer(0, "session", { displayName: "Player", deck: buildDeck(cardId) });
}

it("accepts scripted cards of the allowed build at an automatic table", () => {
  expect(validateDecklist(buildDeck(scriptedId!), { customBuild: payload })).toEqual({ ok: true });
  expect(seatDeck({ cardId: scriptedId! })).not.toThrow();
});

it("accepts a card without effect text and without a script at an automatic table", () => {
  expect(validateDecklist(buildDeck(vanillaId!), { customBuild: payload })).toEqual({ ok: true });
  expect(seatDeck({ cardId: vanillaId! })).not.toThrow();
});

it("accepts unscripted cards only at a manual table", () => {
  expect(validateDecklist(buildDeck(manualId!), { customBuild: payload })).toMatchObject({ ok: false });
  expect(validateDecklist(buildDeck(manualId!), { customBuild: payload, allowsUnscriptedCards: true })).toEqual({
    ok: true,
  });
  expect(seatDeck({ cardId: manualId! })).toThrow("has no script");
  expect(seatDeck({ cardId: manualId!, isManual: true })).not.toThrow();
});

it("refuses another build of the same set and more copies than the limit", () => {
  const otherId = otherPayload.cards[0]!.definition.cardId;
  expect(validateDecklist(buildDeck(otherId), { customBuild: payload })).toMatchObject({ ok: false });
  expect(validateDecklist(buildDeck(scriptedId!, 5), { customBuild: payload })).toMatchObject({ ok: false });
});

it("accepts a full deck of a card with a raised copy limit", () => {
  const deck = buildDeck(raisedLimitId!, 50);
  expect(deck.mainDeck).toEqual(Array<string>(50).fill(raisedLimitId!));
  expect(validateDecklist(deck, { customBuild: payload })).toEqual({ ok: true });
  const mixed = { ...deck, mainDeck: [...deck.mainDeck.slice(5), ...Array<string>(5).fill(vanillaId!)] };
  expect(validateDecklist(mixed, { customBuild: payload })).toMatchObject({ ok: false });
});

it.each([
  ["no options", undefined],
  ["unlimited", { unlimited: true }],
  ["beta battle mode", { betaBattleMode: true }],
  ["an unlimited beta table", { unlimited: true, betaBattleMode: true }],
  ["a frozen banlist", { banlistCards: [] }],
  ["a set format", { format: "BT10" as never }],
  ["manual play without a build", { allowsUnscriptedCards: true }],
  ["sealed play", { rulesPolicy: GameRulesPolicy.SEALED.value }],
  ["sealed play that names the build", { rulesPolicy: GameRulesPolicy.SEALED.value, customBuild: payload }],
])("refuses a loaded custom card with %s", (_description, options) => {
  const verdict = validateDecklist(buildDeck(scriptedId!), options);
  expect(verdict).toMatchObject({ ok: false, reason: expect.stringContaining("is a custom card") });
});

it("refuses a loaded custom card in an official match and in a tournament", () => {
  expect(seatDeck({ cardId: scriptedId!, isCustom: false })).toThrow("is a custom card");
  expect(validateCompetitiveDeck(buildDeck(scriptedId!))).toMatchObject({
    legal: false,
    violations: [{ kind: "outside_format", cardId: scriptedId }],
  });
});

it("refuses a loaded custom card in deck simulation", () => {
  const request = { deck: buildDeck(scriptedId!), opponent: { mirror: true }, games: MATCHUP_GAME_COUNTS[0] };
  expect(() => parseMatchupRequest(request)).toThrow("invalid_deck");
  expect(parseMatchupRequest({ ...request, deck: RED_DECK })).toBeDefined();
});
