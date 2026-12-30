import { memo, useRef } from "react";
import { arenaAppearancePreference } from "@/design/arenaAppearance/arenaAppearancePreference";
import { getMemoryMarkerInk } from "@/design/arenaAppearance/getMemoryMarkerInk";
import { Side } from "@/game/side";
import { useTurnLabel } from "@/game/watchedPlayers/useTurnLabel";
import { memoryCellCenterFraction, shouldDrawMemoryArc, shouldDrawMemoryPrediction } from "@/game/memoryArc";
import { useTranslation } from "@/i18n/useTranslation";
import { MEMORY_SWEEP_CHIP_MS, MEMORY_SWEEP_MS, traversedChips } from "@/game/piece/memoryChips";
import { MemoryArc } from "@/game/piece/MemoryArc";
import { MemoryPredictionArc } from "@/game/piece/MemoryPredictionArc";

function getMemorySide(value: number) {
  if (value === 0) {
    return "zero";
  }
  return value > 0 ? Side.Viewer : Side.Opponent;
}

export const MemoryGauge = memo(function MemoryGauge({
  value,
  turnSide,
  compact,
  phaseLabel,
  phaseSweeping,
  arc,
  prediction,
}: {
  value: number;
  turnSide?: Side;
  compact?: boolean;
  /** Current phase, printed as the pill at the gauge's left end (reference-client style). */
  phaseLabel?: string;
  /** The unsuspend phase is sweeping the board, which the phase pill pulses along with. */
  phaseSweeping?: boolean;
  /** Forces the jump arc, for the showcase page — a match derives it from the value that changed. */
  arc?: { from: number; to: number };
  /** Where memory would land if the held card were played, while one is hovered or dragged. */
  prediction?: number;
}) {
  const { t } = useTranslation();
  const getTurnLabel = useTurnLabel();
  const { memoryColors } = arenaAppearancePreference.useAppearance();
  const markerColor = turnSide ? memoryColors[turnSide] : "#e8ecf4";
  const markerInk = getMemoryMarkerInk(markerColor);
  const markerStyle = {
    "--memory-marker-color": markerColor,
    "--memory-marker-ink": markerInk,
    background: markerColor,
    color: markerInk,
  };
  const turnLabel = turnSide && getTurnLabel(turnSide);
  const gaugeLabel = t("game.memoryGauge", { memory: value > 0 ? `+${value}` : `${value}` });
  const ticks: number[] = [];
  for (let v = 10; v >= -10; v -= 1) {
    ticks.push(v);
  }
  const cv = Math.max(-10, Math.min(10, value));
  // Swept chips are remounted so their keyframes restart, which is why the sweep
  // needs a generation counter rather than a class toggle on a stable element.
  const previousValue = useRef<number | null>(null);
  const sweepGeneration = useRef(0);
  const previous = previousValue.current;
  if (previous !== null && previous !== cv) {
    sweepGeneration.current += 1;
  }
  previousValue.current = cv;
  const swept = previous === null ? [] : traversedChips(previous, cv);
  // A single step is already told by the marker pop, so only a real jump is traced.
  const arcEnds =
    arc ?? (previous !== null && shouldDrawMemoryArc(previous, cv) ? { from: previous, to: cv } : undefined);
  const sweepDelay = (chip: number) => {
    const index = swept.indexOf(chip);
    if (index < 0 || swept.length === 0) {
      return undefined;
    }
    return `${Math.round(((MEMORY_SWEEP_MS - MEMORY_SWEEP_CHIP_MS) * index) / swept.length)}ms`;
  };
  const renderCoin = (v: number) => {
    const isMarker = v === cv;
    const isSwept = swept.includes(v);
    const side = getMemorySide(v);
    const fill = `var(--battle-memory-${side})`;
    const ink = v === 0 ? "var(--battle-memory-zero-ink)" : "#fff";
    return (
      <div
        key={isSwept ? `${v}:${sweepGeneration.current}` : v}
        data-memory-side={side}
        className={`game-memory-coin${isMarker ? " game-memory-coin--marker" : ""}${isSwept ? " game-memory-coin--swept" : ""}${v % 5 === 0 ? " game-memory-coin--five" : ""}`}
        style={isMarker ? markerStyle : { background: fill, color: ink, animationDelay: sweepDelay(v) }}
      >
        <span className="game-memory-coin__n">{Math.abs(v)}</span>
      </div>
    );
  };

  return (
    <div
      className={`game-memory-gauge${compact ? " game-memory-gauge--compact" : ""}`}
      role="img"
      aria-label={gaugeLabel}
      aria-description={turnLabel}
      style={{ display: "flex", minWidth: 0, alignItems: "center", justifyContent: "center" }}
    >
      {phaseLabel ? (
        <span
          className={`game-memory-gauge__phase${phaseSweeping ? " game-memory-gauge__phase--sweeping" : ""}`}
          aria-hidden
        >
          {phaseLabel}
        </span>
      ) : null}
      <div className="game-memory-gauge__track">
        {/* The current value is lit by the chip itself — a wider hexagon wearing a
            crisp ring (game.css). The halo that used to ride over it was positioned
            by cell fraction, which the marker's own extra width puts it beside, and
            a blurred disc that wide washed over its neighbours either way. */}
        {ticks.map(renderCoin)}
        {arcEnds ? <MemoryArc key={sweepGeneration.current} from={arcEnds.from} to={arcEnds.to} /> : null}
        {prediction !== undefined && shouldDrawMemoryPrediction(cv, prediction) ? (
          <MemoryPredictionArc from={cv} to={prediction} />
        ) : null}
        {prediction !== undefined ? (
          <span
            className="game-memory-prediction__marker"
            style={{
              left: `calc(var(--memory-track-pad-x) + (100% - var(--memory-track-pad-x) * 2) * ${memoryCellCenterFraction(prediction)})`,
            }}
            aria-hidden="true"
          />
        ) : null}
      </div>
    </div>
  );
});
