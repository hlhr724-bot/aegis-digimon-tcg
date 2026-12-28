import type { ReactNode } from "react";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { DeckReadiness } from "@/customCards/components/DeckReadiness";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

type Props = { name: string; deck: ResolvedCustomDeck; customBuild: CustomBuildReference; actions?: ReactNode };

function findCoverCardId({ mainDeck, eggDeck }: ResolvedCustomDeck): string | undefined {
  const cardIds = [...mainDeck, ...eggDeck];
  const customCardIds = cardIds.filter(isCustomCardId);
  const getLevel = (cardId: string) => getCardDefinition(cardId)?.level ?? 0;
  return [...(customCardIds.length > 0 ? customCardIds : cardIds)].sort(
    (first, second) => getLevel(second) - getLevel(first),
  )[0];
}

export function ShowcaseDeckTile({ name, deck, customBuild, actions }: Props) {
  useCustomBuildVersion();
  const { t } = useTranslation();
  const coverCardId = findCoverCardId(deck);
  return (
    <article className="cc-deck-tile">
      <header>
        <div className="cc-deck-tile__card">{coverCardId ? <CustomCardFace cardId={coverCardId} /> : null}</div>
        <div>
          <h3>{name}</h3>
          <small>{t("cardLab.deckCounts", { main: deck.mainDeck.length, eggs: deck.eggDeck.length })}</small>
        </div>
      </header>
      <DeckReadiness deck={deck} customBuild={customBuild} />
      {actions ? <div className="cc-button-row">{actions}</div> : null}
    </article>
  );
}
