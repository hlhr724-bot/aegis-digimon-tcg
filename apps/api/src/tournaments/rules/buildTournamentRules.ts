import type { TournamentRules, TournamentStructure } from "@aegis/shared/tournaments/index";
import { defaultTiebreakers } from "@aegis/shared/tournaments/defaultTiebreakers";
import type { TournamentTiebreaker } from "@aegis/shared/tournaments/TournamentTiebreaker";
import type { TournamentPoints } from "@aegis/shared/tournaments/TournamentPoints";
import { playsScoredRounds } from "@aegis/shared/tournaments/playsScoredRounds";

type Params = {
  bestOf: 1 | 3;
  structure?: TournamentStructure;
  tiebreakers?: readonly TournamentTiebreaker[] | null;
  points?: TournamentPoints | null;
  rounds?: number | null;
  topCutSize?: number | null;
  joinMinutes?: number | null;
};
const MINUTE_MS = 60_000;
const MANUAL_TIEBREAKERS = [
  "points",
  "match_win_rate",
  "opponent_match_win_rate",
  "head_to_head",
  "judge_random_draw",
] as const;

const MANUAL_STANDINGS: TournamentRules["standings"] = {
  winPoints: 3,
  drawPoints: 1,
  lossPoints: 0,
  byePoints: 3,
  tiebreakers: MANUAL_TIEBREAKERS,

  winRateFloor: 0.33,
};

const MANUAL_STATE_TIEBREAKERS = [
  "more_security",
  "more_deck_cards_excluding_digi_egg",
  "more_digimon_in_battle_area",
  "last_security_removal",
] as const;

const MANUAL_TIMEOUT: TournamentRules["timeout"] = {
  swiss: "extra_turns_then_draw",
  elimination: "extra_turns_then_state_tiebreak",
  swissExtraTurns: 3,
  eliminationExtraTurns: 5,
  stateTiebreakers: MANUAL_STATE_TIEBREAKERS,
};

const MANUAL_JOIN_MINUTES = 5;
const MATCH_LOSS_AFTER_JOIN_MINUTES = 5;

function buildAttendance(joinMinutes: number | null): TournamentRules["attendance"] {
  const penaltyMinutes = joinMinutes ?? MANUAL_JOIN_MINUTES;
  return {
    joinGraceMs: joinMinutes === null ? null : joinMinutes * MINUTE_MS,
    gameLossAtMs: penaltyMinutes * MINUTE_MS,
    matchLossAtMs: (penaltyMinutes + MATCH_LOSS_AFTER_JOIN_MINUTES) * MINUTE_MS,
  };
}

export function buildTournamentRules({
  bestOf,
  structure,
  tiebreakers,
  points,
  rounds,
  topCutSize,
  joinMinutes = MANUAL_JOIN_MINUTES,
}: Params): TournamentRules {
  const scoring = points
    ? { winPoints: points.win, drawPoints: points.draw, lossPoints: points.loss, byePoints: points.win }
    : {};
  const standings =
    structure && playsScoredRounds(structure)
      ? {
          ...MANUAL_STANDINGS,
          ...scoring,
          tiebreakers: [...(tiebreakers ?? defaultTiebreakers(structure)), "judge_random_draw"],
        }
      : { ...MANUAL_STANDINGS, tiebreakers: [...MANUAL_TIEBREAKERS] };
  return {
    match: {
      winsRequired: bestOf === 1 ? 1 : 2,
      swissDurationMs: (bestOf === 1 ? 25 : 45) * MINUTE_MS,
      topCutDurationMs: (bestOf === 1 ? 25 : 55) * MINUTE_MS,
      finalDurationMs: bestOf === 1 ? 25 * MINUTE_MS : null,
      overtimeMs: 5 * MINUTE_MS,
    },
    attendance: buildAttendance(joinMinutes),
    timeout: { ...MANUAL_TIMEOUT, stateTiebreakers: [...MANUAL_STATE_TIEBREAKERS] },
    standings,
    ...(structure ? { program: { rounds: rounds ?? null, topCutSize: topCutSize ?? null } } : {}),
  };
}
