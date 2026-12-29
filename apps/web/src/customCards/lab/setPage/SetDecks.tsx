import type { CustomBuildPayload, CustomBuildShowcaseDeck } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { getCustomDeckStatus } from "@aegis/shared/customCards/getCustomDeckStatus";
import { EmptyState } from "@/customCards/components/EmptyState";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { ShowcaseDeckTile } from "@/customCards/lab/shared/ShowcaseDeckTile";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/shared/lab.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & { payload: CustomBuildPayload };

export function SetDecks({ payload, navigate }: Props) {
  const { t } = useTranslation();
  const { setId, showcaseDecks } = payload;
  if (showcaseDecks.length === 0) {
    return <EmptyState compact title={t("cardLab.set.noDecks")} body={t("cardLab.set.noDecksBody")} />;
  }

  function renderDeck({ deckId, name, mainDeck, eggDeck }: CustomBuildShowcaseDeck) {
    const deck = { mainDeck, eggDeck, missingCardNumbers: [] };
    const hasManualCards = getCustomDeckStatus({ deck, customBuild: payload }).counts.manual > 0;
    const mode = hasManualCards ? CustomPlayMode.PRIVATE_MANUAL.value : CustomPlayMode.BOT.value;
    return (
      <ShowcaseDeckTile
        key={deckId}
        name={name}
        deck={deck}
        customBuild={payload}
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              navigate(customCardsRoutes.play({ setId, build: payload.build, deckId, mode, isShowcase: true }))
            }
          >
            {t(hasManualCards ? "cardLab.set.createRoom" : "cardLab.set.playBot")}
          </Button>
        }
      />
    );
  }

  return (
    <>
      <p className="cc-lab-lead">{t("cardLab.set.decksLead")}</p>
      <div className="cc-deck-grid">{showcaseDecks.map(renderDeck)}</div>
    </>
  );
}
