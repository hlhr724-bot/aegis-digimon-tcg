import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
/* Public arrival: white turn, readable face, then a narrow upward exit.
   The queue owns the lifetime; the existing card, caption and board design stay ours. */

import { useState, type CSSProperties } from "react";
import { CardFull } from "../design/cards";
import { useTranslation, type Translate } from "../i18n";
import { CardBurst } from "./CardBurst";
import { GrandEntrance } from "@/game/grandEntrance/GrandEntrance";
import type { ZoneShowcase as ZoneShowcaseModel } from "./showcases";
import { showcaseExtraHoldMs } from "./pacing";
import { SHOWCASE_OUT_AT_MS } from "./timings";

const SHOWCASE_CARD_WIDTH = 190;

type GetArrivalCaptionParams = {
  t: Translate;
  showcase: ZoneShowcaseModel;
  card: string;
  playerName: string | undefined;
};

function getArrivalCaption({ t, showcase, card, playerName }: GetArrivalCaptionParams): string {
  const digivolving = showcase.kind === "digivolve";
  if (playerName !== undefined) {
    return t(digivolving ? "showcase.playerDigivolved" : "showcase.playerPlayed", { player: playerName, card });
  }
  if (showcase.mine) {
    return t(digivolving ? "showcase.youDigivolved" : "showcase.youPlayed", { card });
  }
  return t(digivolving ? "showcase.opponentDigivolved" : "showcase.opponentPlayed", { card });
}

export function ZoneShowcase({ showcase, playerName }: { showcase: ZoneShowcaseModel; playerName?: string }) {
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const showcaseName = getCardName(showcase.cardId);
  const digivolving = showcase.kind === "digivolve";
  const [extraHoldMs] = useState(() => showcaseExtraHoldMs(showcase));
  const caption = getArrivalCaption({ t, showcase, card: showcaseName, playerName });
  if (showcase.stage) return <GrandEntrance showcase={showcase} name={showcaseName} caption={caption} />;
  return (
    <div
      className="battle-showcase battle-showcase--arrival"
      data-testid="zone-showcase"
      data-card-id={showcase.cardId}
      data-showcase-key={showcase.key}
      role="status"
      style={
        extraHoldMs > 0
          ? ({ "--t-showcase-out-at": `${SHOWCASE_OUT_AT_MS + extraHoldMs}ms` } as CSSProperties)
          : undefined
      }
    >
      <figure className="battle-showcase__frame">
        <span className="battle-showcase__halo" aria-hidden="true">
          <CardBurst variant={digivolving ? "evolve" : "play"} color={showcase.color} />
        </span>
        <div className="battle-showcase__art">
          <CardFull cardId={showcase.cardId} artId={showcase.artId} width={SHOWCASE_CARD_WIDTH} zoomOnHover={false} />
        </div>
        <figcaption className="battle-showcase__caption">{caption}</figcaption>
      </figure>
    </div>
  );
}
