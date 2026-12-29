/* The strip between the two battle rows: the phase ribbon, the memory gauge and the
   turn control. The ribbon is announced here rather than over the board because it is
   the boundary between the two halves that the phase actually moves. */

import { Phase } from "@aegis/shared/schema/enums";
import type { PhaseBanner } from "@/game/phaseBanner";
import { MemoryGauge } from "@/game/piece/MemoryGauge";
import { TurnControl } from "@/game/piece/TurnControl";
import { PHASES } from "@/game/screen/constants";
import type { Side } from "@/game/side";
import type { TurnControlState } from "@/game/turnControl";
import { useTranslation } from "@/i18n/useTranslation";

export function MemoryBand({
  phaseBanner,
  memory,
  turnSide,
  compact,
  displayedPhase,
  phaseSweeping,
  memoryPrediction,
  turnControlState,
  endPhaseBlocked,
  onEndPhase,
}: {
  phaseBanner: PhaseBanner | null;
  memory: number;
  turnSide: Side;
  compact: boolean;
  displayedPhase: Phase;
  /** The unsuspend sweep is running, which the gauge's phase label animates with. */
  phaseSweeping: boolean;
  /** Where memory would land if the action the pointer is offering were taken. */
  memoryPrediction: number | undefined;
  turnControlState: TurnControlState;
  endPhaseBlocked: boolean;
  onEndPhase: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="game-memory-band" style={{ flexShrink: 0, position: "relative" }}>
      {phaseBanner ? (
        <div
          className="game-phase-banner"
          data-side={phaseBanner.side}
          data-phase-key={phaseBanner.key}
          key={phaseBanner.key}
          role="status"
        >
          <span>{t(phaseBanner.labelKey)}</span>
        </div>
      ) : null}

      <MemoryGauge
        value={memory}
        turnSide={turnSide}
        compact={compact}
        phaseLabel={t(`game.phase.${displayedPhase}` as `game.phase.${Phase}`)}
        phaseSweeping={phaseSweeping}
        prediction={memoryPrediction}
      />
      <TurnControl
        state={turnControlState}
        covered={endPhaseBlocked ? true : undefined}
        onEndPhase={() => !endPhaseBlocked && onEndPhase()}
      />
      {/* A visual summary only: the phase banner above announces each change. */}
      <ol className="game-phase-rail" aria-hidden="true" data-testid="turn-phases">
        {PHASES.map((phase) => (
          <li
            key={phase}
            className="game-phase-rail__step"
            aria-current={phase === displayedPhase ? "step" : undefined}
          >
            {t(`game.phase.${phase}`)}
          </li>
        ))}
      </ol>
    </div>
  );
}
