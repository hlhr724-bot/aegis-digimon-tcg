import { getCardDefinition } from "@aegis/shared/cards/registry";
import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import type { LobbyDeck } from "@/customCards/play/loadLobbyDecks";
import { Icons } from "@/design/icons";
import { IconButton } from "@/design/primitives";
import { SectionHeading } from "@/design/surfaces";
import { colorKey } from "@/design/theme";
import type { DeckListing } from "@/game/decks";
import { useTranslation } from "@/i18n/useTranslation";
import { DeckListCard } from "@/screens/DeckListCard";
import { DeckColorDots } from "@/screens/DeckPicker";
import "@/screens/deckPicker.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  decks: LobbyDeck[];
  selectedKey: string | undefined;
  onSelect: (key: string) => void;
};

function listingFor({ key, name, deck }: LobbyDeck): DeckListing {
  const { mainDeck, eggDeck } = deck;
  const coverCardId = [...mainDeck, ...eggDeck].find(isCustomCardId) ?? mainDeck[0];
  const color = coverCardId ? getCardDefinition(coverCardId)?.colors[0] : undefined;
  return { id: key, name, mainDeck, eggDeck, coverCardId, blurb: "", color: colorKey(color) };
}

export function CustomDeckPicker({ decks, selectedKey, onSelect, navigate }: Props) {
  const { t } = useTranslation();
  return (
    <section className="deck-picker" aria-labelledby="deck-picker-title">
      <header className="deck-picker__header">
        <SectionHeading id="deck-picker-title" title={t("lobby.pickDeck")} />
      </header>
      <div className="lobby-decks">
        {decks.map((choice) => {
          const deck = listingFor(choice);
          return (
            <DeckListCard
              key={choice.key}
              deck={deck}
              customBuild={choice.payload}
              active={choice.key === selectedKey}
              onSelect={() => onSelect(choice.key)}
              subtitle={choice.isShowcase ? t("customCards.play.showcaseDeck") : undefined}
              actions={
                <>
                  <DeckColorDots deck={deck} />
                  {!choice.isShowcase ? (
                    <IconButton
                      size="sm"
                      variant="secondary"
                      label={t("common.edit")}
                      title={t("common.edit")}
                      onClick={() =>
                        navigate(customCardsRoutes.deck({ deckId: choice.deckId, build: choice.payload.build }))
                      }
                    >
                      <Icons.FileText size={16} />
                    </IconButton>
                  ) : null}
                </>
              }
            />
          );
        })}
      </div>
    </section>
  );
}
