import { getCardDefinition } from "@aegis/shared/cards/registry";
import { goldfishHitProbability } from "@aegis/shared/decks/goldfish/goldfishHitProbability";
import { countCurveLevels } from "@aegis/shared/decks/openingHand/countCurveLevels";
import { OPENING_HAND_SIZE } from "@aegis/shared/rules/OPENING_HAND_SIZE";
import { SECURITY_STACK_SIZE } from "@aegis/shared/rules/SECURITY_STACK_SIZE";
import { GameState } from "@aegis/shared/schema/GameState";
import { describe, expect, it } from "vitest";
import { chooseCurveOpening } from "#api/engine/random/chooseCurveOpening";
import { chooseLevel3Opening } from "#api/engine/random/chooseLevel3Opening";
import { finalizeSecurity, makeRng, mulliganRedraw, runSetup, shuffleInPlace } from "#api/engine/setup";
import { MAIN_DECK_SIZE, RED_DECK } from "#api/engine/testDecks";

const HANDS = 5_000;
const REDRAWS = 100;
const CURVE = [
  { cardId: "BT1-010", level: 3, copies: 11 },
  { cardId: "BT1-015", level: 4, copies: 12 },
  { cardId: "BT1-020", level: 5, copies: 10 },
  { cardId: "BT1-025", level: 6, copies: 6 },
  { cardId: "BT1-085", level: undefined, copies: 11 },
];
const typicalDeck = CURVE.flatMap(({ cardId, copies }) => Array.from({ length: copies }, () => cardId));
const deckWithoutLevel3 = typicalDeck.map((cardId) => (cardId === "BT1-010" ? "BT1-085" : cardId));

function countLevels(hand: readonly string[], minimum: number, maximum: number) {
  return hand.filter((cardId) => {
    const level = getCardDefinition(cardId)?.level ?? 0;
    return level >= minimum && level <= maximum;
  }).length;
}

function missesLevel3(hand: readonly string[]) {
  return countLevels(hand, 3, 3) === 0;
}

function isTopHeavy(hand: readonly string[]) {
  return countLevels(hand, 5, 7) >= 4 || countLevels(hand, 6, 7) >= 3;
}

type OpeningParams = { deck: readonly string[]; choose?: typeof chooseCurveOpening };

function sampleOpenings({ deck, choose }: OpeningParams) {
  const rng = makeRng(20_261_226);
  const shuffle = <T>(cards: T[]) => shuffleInPlace(cards, rng);
  return Array.from({ length: HANDS }, () => {
    const shuffled = shuffle([...deck]);
    const order = choose?.({ deck: shuffled, handSize: OPENING_HAND_SIZE, getCardId: (id) => id, shuffle }) ?? shuffled;
    return order.slice(0, OPENING_HAND_SIZE);
  });
}

type RedrawParams = { seed: number; smoothOpeningHands: boolean };

function redraw({ seed, smoothOpeningHands }: RedrawParams) {
  const state = new GameState();
  const deck = { mainDeck: typicalDeck, eggDeck: RED_DECK.eggDeck };
  const setup = runSetup(state, {
    seed,
    seats: [0, 1].map((seat) => ({ deck, sessionId: String(seat), displayName: String(seat) })),
    firstSeat: 0,
    smoothOpeningHands,
  });
  const player = state.players[0]!;
  const shuffles: string[] = [];
  mulliganRedraw(player, setup.rngForSeat(0), (pile) => shuffles.push(pile), smoothOpeningHands);
  return { state, player, shuffles, hand: player.hand.map((card) => card.cardId) };
}

describe("curve opening hands", () => {
  it("measures decks whose cards sit at the expected levels", () => {
    expect(CURVE.map(({ cardId }) => getCardDefinition(cardId)?.level)).toEqual(CURVE.map(({ level }) => level));
    expect(typicalDeck).toHaveLength(MAIN_DECK_SIZE);
  });

  it("deals fewer openings without a level 3 or full of high levels than the level 3 rule", () => {
    const level3 = sampleOpenings({ deck: typicalDeck, choose: chooseLevel3Opening });
    const curve = sampleOpenings({ deck: typicalDeck, choose: chooseCurveOpening });
    expect(curve.filter(missesLevel3).length).toBeLessThan(level3.filter(missesLevel3).length / 2);
    expect(curve.filter(isTopHeavy).length).toBeLessThan(level3.filter(isTopHeavy).length / 2);
  });

  it("matches the odds the deck editor shows", () => {
    const curve = sampleOpenings({ deck: typicalDeck, choose: chooseCurveOpening });
    for (const { cardId } of CURVE) {
      const exact = goldfishHitProbability({
        deckLevels: countCurveLevels(typicalDeck),
        groups: [countCurveLevels(typicalDeck.filter((id) => id === cardId))],
        draws: 0,
        mulligan: false,
      });
      const sampled = curve.filter((hand) => hand.includes(cardId)).length / HANDS;
      expect(Math.abs(sampled - exact)).toBeLessThan(0.03);
    }
  });

  it("can still deal an opening without a level 3", () => {
    const curve = sampleOpenings({ deck: typicalDeck, choose: chooseCurveOpening });
    expect(curve.filter(missesLevel3).length).toBeGreaterThan(0);
  });

  it("follows the curve of a deck that has no level 3", () => {
    const plain = sampleOpenings({ deck: deckWithoutLevel3 });
    const curve = sampleOpenings({ deck: deckWithoutLevel3, choose: chooseCurveOpening });
    expect(curve.filter(isTopHeavy).length).toBeLessThan(plain.filter(isTopHeavy).length / 2);
  });

  it("smooths the mulligan redraw", () => {
    const seeds = Array.from({ length: REDRAWS }, (_, seed) => seed);
    const plain = seeds.filter((seed) => missesLevel3(redraw({ seed, smoothOpeningHands: false }).hand));
    const curve = seeds.filter((seed) => missesLevel3(redraw({ seed, smoothOpeningHands: true }).hand));
    expect(curve.length).toBeLessThan(plain.length / 2);
  });

  it("keeps every card, the zone sizes and one visible shuffle per pile through a redraw", () => {
    const { state, player, shuffles } = redraw({ seed: 29, smoothOpeningHands: true });
    expect(shuffles).toEqual(["deck", "eggDeck"]);
    finalizeSecurity(state);
    expect(player.hand).toHaveLength(OPENING_HAND_SIZE);
    expect(player.security).toHaveLength(SECURITY_STACK_SIZE);
    const cards = [...player.hand, ...player.security, ...player.deck];
    expect(cards.map((card) => card.cardId).sort()).toEqual([...typicalDeck].sort());
    expect(new Set(cards.map((card) => card.instanceId)).size).toBe(MAIN_DECK_SIZE);
  });
});
