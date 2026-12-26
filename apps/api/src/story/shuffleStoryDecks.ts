import { catalogStoryBattles } from "@aegis/shared/story/catalogStoryBattles";
import { chooseCurveOpening } from "#api/engine/random/chooseCurveOpening";
import type { ScenarioFixture } from "#api/engine/scenario/types";
import { makeRng, seatSeed, shuffleInPlace } from "#api/engine/setup";

type Params = { fixture: ScenarioFixture; seed: number; randomKey: string };

export function shuffleStoryDecks({ fixture, seed, randomKey }: Params): void {
  const drawOpening = catalogStoryBattles.some((battle) => battle.id === fixture.name);
  for (const seat of [0, 1] as const) {
    const board = fixture.board[seat];
    if (!board) {
      continue;
    }
    const rng = makeRng(seatSeed(seed, seat), randomKey);
    const hand = board.hand ?? [];
    const security = Array.isArray(board.security) ? board.security : [];
    const deck = drawOpening && board.deck ? [...hand, ...security, ...board.deck] : board.deck;
    if (deck) {
      shuffleInPlace(deck, rng);
    }
    if (board.eggDeck) {
      shuffleInPlace(board.eggDeck, rng);
    }
    if (drawOpening && deck) {
      const opening = chooseCurveOpening({
        deck,
        handSize: hand.length,
        getCardId: (card) => (typeof card === "string" ? card : card.card),
        shuffle: (cards) => shuffleInPlace(cards, rng),
      });
      board.hand = opening.slice(0, hand.length);
      board.security = opening.slice(hand.length, hand.length + security.length);
      board.deck = opening.slice(hand.length + security.length);
    }
  }
}
