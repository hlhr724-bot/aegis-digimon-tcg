/* The ribbon that announces whose turn has just begun. Which side it leans from is
   the only thing the viewer's seat changes about it. */

import type { Seat } from "@aegis/shared";
import type { TurnTransitionCue } from "../../match/types";
import { Side } from "@/game/side";
import { useTurnLabel } from "@/game/watchedPlayers/useTurnLabel";

export function TurnBanner({ transition, viewerSeat }: { transition: TurnTransitionCue; viewerSeat: Seat }) {
  const getTurnLabel = useTurnLabel();
  const mine = transition.nextSeat === viewerSeat;
  return (
    <div
      className={`game-turn-banner${mine ? " game-turn-banner--you" : " game-turn-banner--opp"}`}
      data-turn-key={`${transition.endingSeat}:${transition.turnCount}`}
    >
      <span>{getTurnLabel(mine ? Side.Viewer : Side.Opponent)}</span>
    </div>
  );
}
