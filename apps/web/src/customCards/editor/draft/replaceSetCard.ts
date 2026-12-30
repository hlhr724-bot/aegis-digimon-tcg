import type { CustomSetCard, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";

type Params = { set: OwnCustomSet; card: CustomSetCard };

export function replaceSetCard({ set, card }: Params): OwnCustomSet {
  const others = set.cards.filter(({ cardNumber }) => cardNumber !== card.cardNumber);
  const cards = [...others, card].sort((first, second) => first.cardNumber - second.cardNumber);
  return { ...set, cards, cardCount: cards.length };
}
