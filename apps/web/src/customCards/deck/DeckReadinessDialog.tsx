import { getCardDefinition } from "@aegis/shared/cards/registry";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type {
  CustomDeckContents,
  CustomDeckStatus,
  ResolvedCustomDeck,
} from "@aegis/shared/customCards/CustomDeckContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { DeckReadiness } from "@/customCards/components/DeckReadiness";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { getPlayModeReasonKey } from "@/customCards/deck/getPlayModeReasonKey";
import { Icons, type IconComponent } from "@/design/icons";
import { Button } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  name: CustomDeckContents["name"];
  deck: ResolvedCustomDeck;
  status: CustomDeckStatus;
  customBuild: CustomBuildReference;
  counts: Readonly<Record<string, number>>;
  onRemoveAll: (cardId: string) => void;
  onOpenCard: (cardId: string) => void;
  onClose: () => void;
};

const PLACES: Record<CustomPlayMode, { labelKey: TranslationKey; icon: IconComponent }> = {
  [CustomPlayMode.QUEUE.value]: { labelKey: "customCards.name.customQueue", icon: Icons.Swords },
  [CustomPlayMode.BOT.value]: { labelKey: "customCards.name.bot", icon: Icons.Bot },
  [CustomPlayMode.PRIVATE_AUTOMATIC.value]: { labelKey: "customDeck.places.automatic", icon: Icons.Lock },
  [CustomPlayMode.PRIVATE_MANUAL.value]: { labelKey: "customDeck.places.manual", icon: Icons.Hand },
};

export function DeckReadinessDialog({
  name,
  deck,
  status,
  customBuild,
  counts,
  onRemoveAll,
  onOpenCard,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const getCardName = useTranslatedCardName();
  const manualCardIds = Object.keys(counts).filter((cardId) => getCardDefinition(cardId)?.custom?.isScripted === false);
  return (
    <SheetDialog eyebrow={name} title={t("customDeck.places.title")} onClose={onClose}>
      <DeckReadiness deck={deck} customBuild={customBuild} detail />
      <ul className="cc-deck-places">
        {Object.values(CustomPlayMode).map(({ value: mode }) => {
          const { labelKey, icon: Icon } = PLACES[mode];
          const isAllowed = status.playModes.includes(mode);
          const AnswerIcon = isAllowed ? Icons.Check : Icons.X;
          return (
            <li key={mode} data-allowed={isAllowed}>
              <Icon size={20} />
              <div>
                <b>{t(labelKey)}</b>
                <span>{t(getPlayModeReasonKey({ mode, status }))}</span>
              </div>
              <strong>
                <AnswerIcon size={16} />
                {t(isAllowed ? "customDeck.places.yes" : "customDeck.places.no")}
              </strong>
            </li>
          );
        })}
      </ul>
      {manualCardIds.length > 0 ? (
        <section className="cc-deck-manual">
          <h3>{t("customDeck.places.manualCards")}</h3>
          <p>{t("customDeck.places.manualCardsHint")}</p>
          <ul>
            {manualCardIds.map((cardId) => {
              const cardName = getCardName(cardId) || t("customCards.name.unnamedCard");
              return (
                <li key={cardId}>
                  <CustomCardFace cardId={cardId} />
                  <div>
                    <b>{cardName}</b>
                    <span>{t("customDeck.places.copies", { count: counts[cardId] ?? 0 })}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t("customDeck.places.seeCardNamed", { name: cardName })}
                    onClick={() => onOpenCard(cardId)}
                  >
                    {t("customDeck.places.seeCard")}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={t("customDeck.places.removeAll", { name: cardName })}
                    onClick={(event) => {
                      event.currentTarget.closest<HTMLElement>('[role="dialog"]')?.focus();
                      onRemoveAll(cardId);
                    }}
                  >
                    {t("customCards.action.remove")}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      <p className="cc-deck-legality">
        <Icons.Info size={16} />
        <span>{t("customCards.notice.onlyCustom")}</span>
      </p>
    </SheetDialog>
  );
}
