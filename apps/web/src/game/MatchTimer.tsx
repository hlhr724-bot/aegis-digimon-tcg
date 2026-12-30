import { RankedRoundTimer } from "@/ranked/RankedRoundTimer";
import { MatchInactivity } from "@aegis/shared/MatchInactivity";
import { MATCH_TIMER_TIMEOUT_LIMIT } from "@aegis/shared/matchTimer";
import { createPortal } from "react-dom";
import type { GameState, Seat } from "@aegis/shared";
import { useTranslation } from "../i18n";
import { Side } from "@/game/side";
import { useWatchedPlayers } from "@/game/watchedPlayers/useWatchedPlayers";
import { RematchStatus } from "@aegis/shared/protocol/RematchStatus";
import "./matchTimer.css";

export function formatMatchTime(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

/** Reads live authoritative state, never the board's held animation snapshot. */
export function MatchTimer({
  state,
  seat,
  opponent = false,
  docked = false,
}: {
  state: GameState;
  seat: Seat;
  opponent?: boolean;
  docked?: boolean;
}) {
  const { t } = useTranslation();
  const watchedPlayers = useWatchedPlayers();
  if (!state.matchTimer) return null;
  const mulligan = state.pendingDecision?.kind === "mulligan" && state.pendingDecision.seat === seat;
  const bank = mulligan
    ? seat === 0
      ? state.mulliganTimerRemaining0
      : state.mulliganTimerRemaining1
    : seat === 0
      ? state.timerRemaining0
      : state.timerRemaining1;
  const remaining = Math.max(0, Math.ceil(bank));
  const active = !state.gameOver && state.timerActiveSeat === seat;
  const low = remaining <= (mulligan ? 10 : 30);
  const hasDecisionBudget = !state.gameOver && !mulligan && state.inactivitySeat === seat;
  const inactivity = active && hasDecisionBudget && state.inactivityRemainingSeconds <= MatchInactivity.warningSeconds;
  const decisionInfo = hasDecisionBudget
    ? t("game.timer.decisionAndMatch", { decision: state.inactivityRemainingSeconds, match: remaining })
    : "";
  const warning = inactivity ? t("game.timer.inactivityWarning", { seconds: state.inactivityRemainingSeconds }) : "";
  const timeouts = seat === 0 ? state.timerTimeouts0 : state.timerTimeouts1;
  const timeoutInfo =
    timeouts > 0 ? t("game.timer.timeoutInfo", { count: timeouts, limit: MATCH_TIMER_TIMEOUT_LIMIT }) : "";
  const owner =
    watchedPlayers?.[opponent ? Side.Opponent : Side.Viewer] ?? t(opponent ? "game.timer.opponent" : "game.timer.you");
  const label = mulligan ? `${owner} (${t("game.timer.mulligan")})` : owner;
  return (
    <div
      className="match-timer"
      data-clock={mulligan ? "mulligan" : "match"}
      data-active={active || undefined}
      data-low={low || inactivity || undefined}
      title={warning || decisionInfo || undefined}
      data-decision-budget={hasDecisionBudget || undefined}
      data-side={opponent ? "opponent" : "player"}
      data-docked={docked || undefined}
      data-testid={
        docked && opponent ? "docked-opponent-match-timer" : opponent ? "opponent-match-timer" : "viewer-match-timer"
      }
      role="timer"
      aria-label={`${label}: ${formatMatchTime(remaining)}. ${t(active ? "game.playing" : "game.timer.paused")}${decisionInfo ? `. ${decisionInfo}` : ""}${warning ? ` ${warning}` : ""}${timeoutInfo ? `. ${timeoutInfo}` : ""}`}
    >
      {opponent || docked ? (
        <span className="match-timer__owner" aria-hidden="true">
          <span>{owner}</span>
        </span>
      ) : null}
      {mulligan ? (
        <span className="match-timer__budget" data-budget="mulligan" data-low={low || undefined} aria-hidden="true">
          <span className="match-timer__caption">{t("game.timer.mulligan")}</span>
          <strong className="match-timer__value">{remaining}</strong>
        </span>
      ) : (
        <>
          {hasDecisionBudget ? (
            <span
              className="match-timer__budget"
              data-budget="decision"
              data-low={inactivity || undefined}
              aria-hidden="true"
            >
              <span className="match-timer__caption">
                {t(inactivity ? "game.timer.inactivity" : "game.timer.decisionLabel")}
              </span>
              <strong className="match-timer__value">{state.inactivityRemainingSeconds}</strong>
            </span>
          ) : null}
          <span className="match-timer__budget" data-budget="match" data-low={low || undefined} aria-hidden="true">
            <span className="match-timer__caption">{t("game.timer.matchLabel")}</span>
            <strong className="match-timer__value">{remaining}</strong>
          </span>
        </>
      )}
      {timeouts > 0 ? (
        <span className="match-timer__budget" data-budget="timeouts" data-low aria-hidden="true">
          <span className="match-timer__caption">{t("game.timer.timeouts")}</span>
          <strong className="match-timer__value">{`${timeouts}/${MATCH_TIMER_TIMEOUT_LIMIT}`}</strong>
        </span>
      ) : null}
      {!opponent ? <RankedRoundTimer state={state} /> : null}
    </div>
  );
}

/** The series score beside the clock, from the viewer's side; nothing in a single game. */
export function SeriesBadge({ state, viewerSeat }: { state: GameState; viewerSeat: Seat }) {
  const { t } = useTranslation();
  const series = state.series;
  if (!series || series.bestOf <= 1 || series.rematchStatus === RematchStatus.ACCEPTED.value) {
    return null;
  }
  const you = viewerSeat === 0 ? series.wins0 : series.wins1;
  const opponent = viewerSeat === 0 ? series.wins1 : series.wins0;
  const values = { game: series.gameNumber, bestOf: series.bestOf, you, opponent };
  return (
    <span className="series-badge" role="status" aria-label={t("game.series.badgeLabel", values)}>
      <span className="series-badge__game" aria-hidden="true">
        {t("game.series.badgeGame", values)}
      </span>
      <span aria-hidden="true">{t("game.series.badgeScore", values)}</span>
    </span>
  );
}

export function viewerDecisionTimed(state: GameState, seat: Seat): boolean {
  return state.matchTimer && !state.gameOver && state.pendingDecision?.seat === seat;
}

/**
 * Keep both clocks visible while the viewer's decision sheet covers the player
 * identities. The opponent's decision opens no sheet, so the header clocks stay.
 */
export function DecisionMatchTimer({ state, seat }: { state: GameState; seat: Seat }) {
  if (!viewerDecisionTimed(state, seat) || typeof document === "undefined") return null;
  return createPortal(
    <div className="game-decision-clocks">
      <MatchTimer state={state} seat={(1 - seat) as Seat} opponent />
      <MatchTimer state={state} seat={seat} />
    </div>,
    document.body,
  );
}
