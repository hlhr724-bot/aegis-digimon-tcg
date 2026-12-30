import { expect, it } from "vitest";
import { $numFields } from "@colyseus/schema";
import { GameState } from "#shared/schema/GameState";

it("preserves every existing synchronized GameState field ordinal before appending new ones", () => {
  const metadata = (GameState as unknown as Record<symbol, Record<PropertyKey, unknown>>)[Symbol.metadata]!;
  const last = metadata[$numFields as unknown as PropertyKey] as number;
  const names = Array.from({ length: last + 1 }, (_, index) => metadata[index]);
  expect(names).toMatchObject([
    {
      name: "matchLogId",
    },
    {
      name: "matchId",
    },
    {
      name: "roomCode",
    },
    {
      name: "phase",
    },
    {
      name: "turnCount",
    },
    {
      name: "turnSeat",
    },
    {
      name: "isFirstPlayersFirstTurn",
    },
    {
      name: "memory",
    },
    {
      name: "players",
    },
    {
      name: "pendingDecision",
    },
    {
      name: "combatWindow",
    },
    {
      name: "stateVersion",
    },
    {
      name: "matchTimer",
    },
    {
      name: "spectatorsSeeHands",
    },
    {
      name: "timerStartSeconds",
    },
    {
      name: "timerRefillSeconds",
    },
    {
      name: "timerRemaining0",
    },
    {
      name: "timerRemaining1",
    },
    {
      name: "timerActiveSeat",
    },
    {
      name: "inactivitySeat",
    },
    {
      name: "inactivityRemainingSeconds",
    },
    {
      name: "mulliganTimerRemaining0",
    },
    {
      name: "mulliganTimerRemaining1",
    },
    {
      name: "gameOver",
    },
    {
      name: "winnerSeat",
    },
    {
      name: "spectatorCode",
    },
    {
      name: "series",
    },
    {
      name: "unlimited",
    },
    {
      name: "format",
    },
    {
      name: "allowRollback",
    },
    {
      name: "rollbackRevision",
    },
    {
      name: "rollbackRequestId",
    },
    {
      name: "rollbackRequesterSeat",
    },
    {
      name: "rollbackKind",
    },
    {
      name: "rollbackBusy",
    },
    {
      name: "canUndoAction",
    },
    {
      name: "canRollbackTurn",
    },
    {
      name: "undoActionSeat",
    },
    {
      name: "rollbackTurnSeat",
    },
    {
      name: "rankedDeadlineAt",
    },
    {
      name: "rankedRemainingSeconds",
    },
    {
      name: "rankedOvertimeTurn",
    },
    {
      name: "gameMode",
    },
    {
      name: "manual",
    },
    {
      name: "guestApproval",
    },
    {
      name: "durationSeconds",
    },
    {
      name: "continueVsBotSeat",
    },
    {
      name: "practiceContinuation",
    },
    {
      name: "rulesPolicy",
    },
    {
      name: "spectatorsCanChat",
    },
    {
      name: "timerTimeouts0",
    },
    {
      name: "timerTimeouts1",
    },
    {
      name: "controlsBothSeats",
    },
    {
      name: "customBuild",
    },
    {
      name: "customFailureReason",
    },
    {
      name: "customFailureCardId",
    },
  ]);
});
