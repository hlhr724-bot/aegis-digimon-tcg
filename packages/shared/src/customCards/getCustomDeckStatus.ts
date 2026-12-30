import { getCardDefinition } from "#shared/cards/registry";
import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import type { CustomDeckStatus, ResolvedCustomDeck } from "#shared/customCards/CustomDeckContracts";
import { CustomPlayMode } from "#shared/customCards/CustomPlayMode";
import { isCustomCardId } from "#shared/customCards/isCustomCardId";
import { deckLegality } from "#shared/decks/legality";
import { CardKind } from "#shared/schema/enums";

type Params = { deck: ResolvedCustomDeck; customBuild: CustomBuildReference };

export function getCustomDeckStatus({ deck, customBuild }: Params): CustomDeckStatus {
  const cardIds = [...deck.mainDeck, ...deck.eggDeck];
  const customCardIds = cardIds.filter(isCustomCardId);
  const scripted = customCardIds.filter((cardId) => getCardDefinition(cardId)?.custom?.isScripted).length;
  const manual = customCardIds.length - scripted;
  const legality = deckLegality(deck, { customBuild });
  const isPlayable = legality.legal && deck.missingCardNumbers.length === 0;
  return {
    counts: { official: cardIds.length - customCardIds.length, scripted, manual },
    legality,
    misplacedCards: [
      ...new Set([
        ...deck.mainDeck.filter((cardId) => isDigiEggCard(cardId) === true),
        ...deck.eggDeck.filter((cardId) => isDigiEggCard(cardId) === false),
      ]),
    ],
    missingCardNumbers: deck.missingCardNumbers,
    playModes: isPlayable
      ? Object.values(CustomPlayMode)
          .filter((mode) => manual === 0 || !mode.requiresScriptedCards)
          .map((mode) => mode.value)
      : [],
  };
}

function isDigiEggCard(cardId: string): boolean | undefined {
  return getCardDefinition(cardId)?.kinds.includes(CardKind.DigiEgg);
}
