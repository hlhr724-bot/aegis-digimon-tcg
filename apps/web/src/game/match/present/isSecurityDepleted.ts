import type { MatchCues } from "@/game/match/types";
import type { presentedSeats } from "@/game/screen/model/presentedSeats";
import { shieldSecurityCount } from "@/game/securityClash";
import type { GameState, Seat } from "@aegis/shared";

type Params = {
  shownState: Pick<GameState, "turnCount">;
  seats: Pick<ReturnType<typeof presentedSeats>, "shownViewer" | "shownOpponent">;
  viewerSeat: Seat;
  cues: Pick<MatchCues, "heldSecurityCounts" | "securityDealCounts">;
};

export function isSecurityDepleted({ shownState, seats, viewerSeat, cues }: Params): boolean {
  if (shownState.turnCount === 0 || cues.securityDealCounts.size > 0) {
    return false;
  }
  const opponentSeat: Seat = viewerSeat === 0 ? 1 : 0;
  return (
    shieldSecurityCount(seats.shownViewer.securityCount, cues.heldSecurityCounts.get(viewerSeat)) === 0 ||
    shieldSecurityCount(seats.shownOpponent.securityCount, cues.heldSecurityCounts.get(opponentSeat)) === 0
  );
}
