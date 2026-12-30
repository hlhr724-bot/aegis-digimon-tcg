import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomShowcaseDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { resolveCustomDeck } from "@aegis/shared/customCards/resolveCustomDeck";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { DashedAction } from "@/customCards/lab/shared/DashedAction";
import { ShowcaseDeckTile } from "@/customCards/lab/shared/ShowcaseDeckTile";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  set: OwnCustomSet;
  customBuild: CustomBuildReference;
  onDelete: (deck: CustomShowcaseDeck) => void;
};

export function WorkspaceDecks({ set, customBuild, navigate, onDelete }: Props) {
  const { t } = useTranslation();
  const { setId, showcaseDecks, cards } = set;
  const limit = customCardLimits.showcaseDecksPerSet;
  const freeCount = limit - showcaseDecks.length;
  const cardNumbers = new Set(cards.map(({ cardNumber }) => cardNumber));
  return (
    <>
      <p className="cc-lab-lead">
        {t(freeCount > 0 ? "cardLab.workspace.decksLead" : "cardLab.workspace.decksFull", { count: limit })}
      </p>
      <div className="cc-deck-grid">
        {showcaseDecks.map((deck) => (
          <ShowcaseDeckTile
            key={deck.deckId}
            name={deck.name}
            deck={resolveCustomDeck({ deck, customBuild, cardNumbers })}
            customBuild={customBuild}
            actions={
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Icons.Pencil}
                  aria-label={`${t("cardLab.workspace.editDeck")}: ${deck.name}`}
                  onClick={() => navigate(customCardsRoutes.showcaseDeck({ setId, deckId: deck.deckId }))}
                >
                  {t("cardLab.workspace.editDeck")}
                </Button>
                <IconButton
                  variant="ghost"
                  label={t("cardLab.workspace.deleteNamed", { name: deck.name })}
                  onClick={() => onDelete(deck)}
                >
                  <Icons.Trash size={18} />
                </IconButton>
              </>
            }
          />
        ))}
        {freeCount > 0 ? (
          <DashedAction
            title={t("cardLab.workspace.addDeck")}
            hint={t("cardLab.workspace.decksLeft", { count: freeCount })}
            onClick={() => navigate(customCardsRoutes.showcaseDeck({ setId }))}
          />
        ) : null}
      </div>
    </>
  );
}
