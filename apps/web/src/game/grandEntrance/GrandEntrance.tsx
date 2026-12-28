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
const WIRE_FILTER = "grand-entrance-wire";
const TUNNEL_STEP = 1.25;
const TUNNEL_HALVES = Array.from({ length: 16 }, (_, depth) => 100 / TUNNEL_STEP ** depth);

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
  const card = <CardFull cardId={cardId} artId={artId} width={CARD_WIDTH} zoomOnHover={false} />;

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
          "--grand-tunnel-step": TUNNEL_STEP,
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
            <span className="grand-entrance__grid">
              <svg viewBox="-100 -100 200 200">
                {TUNNEL_HALVES.map((half) => (
                  <rect key={half} x={-half} y={-half} width={half * 2} height={half * 2} />
                ))}
              </svg>
            </span>
            <span className="grand-entrance__bits" />
            <span className="grand-entrance__ring" />
            <span className="grand-entrance__streak" />
            <div className="grand-entrance__flight">
              <div className="grand-entrance__rise">
                <span className="grand-entrance__glow" />
                <div className="grand-entrance__art">
                  {card}
                  {pixels && stage === GrandEntranceStage.ARRIVING.value ? (
                    <>
                      <svg className="grand-entrance__defs">
                        <filter id={WIRE_FILTER} colorInterpolationFilters="sRGB">
                          <feGaussianBlur in="SourceGraphic" stdDeviation="0.4" result="fine" />
                          <feGaussianBlur in="SourceGraphic" stdDeviation="1.3" result="soft" />
                          <feBlend in="fine" in2="soft" mode="difference" />
                          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  7 7 7 0 -0.7" />
                        </filter>
                      </svg>
                      <div
                        className="grand-entrance__wire"
                        style={{ filter: `url(#${WIRE_FILTER}) drop-shadow(0 0 3px ${light})` }}
                      >
                        {card}
                      </div>
                      <GrandEntrancePixels build={timings.rise} resolve={timings.reveal} light={light} />
                    </>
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
