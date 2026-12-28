import type { CustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import type { CustomSetIdentity } from "@/customCards/builds/CustomSetIdentity";
import { SetIdentityRow } from "@/customCards/components/SetIdentityRow";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { formatLabDate } from "@/customCards/lab/shared/formatLabDate";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/mine/mySets.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  setId: string;
  set: CustomSetIdentity | undefined;
  decks: readonly CustomDeck[];
  onDelete: (deck: CustomDeck) => void;
};

export function CustomDeckGroup({ setId, set, decks, onDelete, navigate }: Props) {
  const { t, locale } = useTranslation();
  return (
    <section className="cc-deck-group">
      <SetIdentityRow
        name={set?.name ?? t("cardLab.mine.unknownSet")}
        colors={set?.colors ?? []}
        glyphSize="small"
        trailing={
          set ? (
            <Button
              variant="ghost"
              size="sm"
              icon={Icons.Plus}
              onClick={() => navigate(customCardsRoutes.newDeck({ setId }))}
            >
              {t("customCards.action.buildDeck")}
            </Button>
          ) : undefined
        }
      />
      <ul className="cc-lab-rows">
        {decks.map((deck) => (
          <li key={deck.deckId} className="cc-lab-row">
            <b className="cc-lab-row__name">{deck.name}</b>
            <p className="cc-lab-row__detail">
              <span>{t("cardLab.deckCounts", { main: deck.mainDeck.length, eggs: deck.eggDeck.length })}</span>
              <span>
                {t("customCards.set.updated", { date: formatLabDate({ timestamp: deck.updatedAt, locale }) })}
              </span>
            </p>
            <div className="cc-lab-row__actions">
              <Button
                variant="secondary"
                size="sm"
                aria-label={`${t("cardLab.workspace.editDeck")}: ${deck.name}`}
                onClick={() => navigate(customCardsRoutes.deck({ deckId: deck.deckId }))}
              >
                {t("cardLab.workspace.editDeck")}
              </Button>
              <IconButton
                variant="ghost"
                label={t("cardLab.mine.deleteDeck", { name: deck.name })}
                onClick={() => onDelete(deck)}
              >
                <Icons.Trash size={18} />
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
