import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { DeckReadiness } from "@/customCards/components/DeckReadiness";
import type { PlayDeck } from "@/customCards/play/PlayDeck";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { Panel } from "@/design/surfaces";
import { useTranslation } from "@/i18n/useTranslation";
import "@/screens/lobby.css";

type Props = {
  playDeck: PlayDeck;
  customBuild: CustomBuildReference;
  startLabel: string;
  canStart: boolean;
  onStart: () => void;
};

export function PlayDeckBand({ playDeck: { name, deck }, customBuild, startLabel, canStart, onStart }: Props) {
  const { t } = useTranslation();
  const cardIds = [...deck.mainDeck, ...deck.eggDeck];
  const coverCardId = cardIds.find(isCustomCardId) ?? cardIds[0];
  return (
    <Panel as="section" className="lobby-active-strip" aria-label={t("customCards.play.customDeck")}>
      <div className="lobby-active-strip__jump">
        <span className="lobby-active-strip__thumb">
          {coverCardId ? <CustomCardFace cardId={coverCardId} /> : null}
        </span>
        <span className="lobby-active-strip__text">
          <span className="lobby-active-strip__eyebrow">{t("customCards.play.customDeck")}</span>
          <span className="lobby-active-strip__name">{name}</span>
          <span className="lobby-active-strip__meta">
            {t("cardLab.deckCounts", { main: deck.mainDeck.length, eggs: deck.eggDeck.length })}
          </span>
          <DeckReadiness deck={deck} customBuild={customBuild} compact />
        </span>
      </div>
      <Button icon={Icons.Swords} size="lg" disabled={!canStart} onClick={onStart}>
        {startLabel}
      </Button>
    </Panel>
  );
}
