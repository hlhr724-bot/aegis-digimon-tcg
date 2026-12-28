import { useLayoutEffect, useRef, useState, type AnimationEvent, type CSSProperties } from "react";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CardFull } from "@/design/cards";
import { getGrandEntranceTimings } from "@/game/grandEntrance/getGrandEntranceTimings";
import { GrandEntrancePixels } from "@/game/grandEntrance/GrandEntrancePixels";
import { grandEntrancePixelsPreference } from "@/game/grandEntrance/grandEntrancePixelsPreference";
import { GrandEntranceStage } from "@/game/grandEntrance/GrandEntranceStage";
import { measureGrandEntranceLanding } from "@/game/grandEntrance/measureGrandEntranceLanding";
import { burstPalette, type ZoneShowcase } from "@/game/showcases";
import { TIMINGS } from "@/game/timings";
import "@/game/grandEntrance/grandEntrance.css";

const CARD_WIDTH = 300;
const LAND_ANIMATION = "grand-entrance-land";

type GrandEntranceProps = {
  showcase: ZoneShowcase;
  name: string;
  caption: string;
};

export function GrandEntrance({ showcase, name, caption }: GrandEntranceProps) {
  const root = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const [timings] = useState(() => getGrandEntranceTimings(showcase));
  const { cardId, artId, permanentId, stage } = showcase;
  const light = burstPalette("evolve", showcase.color).edge;
  const pixels = grandEntrancePixelsPreference.useEnabled();

  function aim() {
    const landing = anchor.current && measureGrandEntranceLanding({ anchor: anchor.current, permanentId });
    if (!landing || !root.current) {
      return;
    }
    root.current.style.setProperty("--grand-x", `${landing.x}px`);
    root.current.style.setProperty("--grand-y", `${landing.y}px`);
    root.current.style.setProperty("--grand-slot", `${landing.width}px`);
    root.current.style.setProperty("--grand-turn", landing.turned ? "90deg" : "0deg");
    const card = anchor.current?.querySelector<HTMLElement>(".grand-entrance__flight");
    if (card?.offsetWidth) {
      root.current.style.setProperty("--grand-scale", String(landing.width / card.offsetWidth));
    }
  }

  useLayoutEffect(aim, [permanentId, stage]);

  function handleAnimationStart(event: AnimationEvent) {
    if (event.animationName === LAND_ANIMATION) {
      aim();
    }
  }

  return (
    <div
      ref={root}
      className="grand-entrance"
      data-testid="zone-showcase"
      data-card-id={cardId}
      data-showcase-key={showcase.key}
      data-stage={stage}
      data-pixels={pixels ? "on" : "off"}
      data-side={showcase.mine ? "you" : "opp"}
      role="status"
      onAnimationStart={handleAnimationStart}
      style={
        {
          "--grand-light": light,
          "--t-grand-rise": `${timings.rise}ms`,
          "--t-grand-reveal": `${timings.reveal}ms`,
          "--t-grand-land-at": `${timings.landAt}ms`,
          "--t-grand-land": `${timings.land}ms`,
          "--t-grand-impact": `${TIMINGS.grandEntranceImpact}ms`,
          "--t-grand-calm": `${TIMINGS.grandEntranceCalm}ms`,
        } as CSSProperties
      }
    >
      <span className="aegis-sr-only">{caption}</span>
      <span className="grand-entrance__shade" />
      <div ref={anchor} className="grand-entrance__anchor" aria-hidden="true">
        {stage === GrandEntranceStage.LANDED.value ? (
          <>
            <span className="grand-entrance__flash" />
            <span className="grand-entrance__shock" />
          </>
        ) : (
          <>
            <span className="grand-entrance__grid" />
            <span className="grand-entrance__bits" />
            <span className="grand-entrance__ring" />
            <span className="grand-entrance__streak" />
            <div className="grand-entrance__flight">
              <div className="grand-entrance__rise">
                <span className="grand-entrance__glow" />
                <div className="grand-entrance__art">
                  <CardFull cardId={cardId} artId={artId} width={CARD_WIDTH} zoomOnHover={false} />
                  {pixels && stage === GrandEntranceStage.ARRIVING.value ? (
                    <GrandEntrancePixels build={timings.rise} resolve={timings.reveal} light={light} />
                  ) : null}
                </div>
              </div>
            </div>
            <div className="grand-entrance__plate">
              <span className="grand-entrance__level">Lv.{getCardDefinition(cardId)?.level}</span>
              <strong className="grand-entrance__name">{name}</strong>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
