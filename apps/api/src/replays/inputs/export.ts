import { GameMode } from "@aegis/shared/manual/GameMode";
import { isReplayActionAnswer } from "@aegis/shared/replays/isReplayActionAnswer";
import { gzipSync } from "node:zlib";
import type { DecisionRequest, GameState, ReplaySummary, SequencedServerEvent } from "@aegis/shared";
import { ReplayRecording } from "../recording.js";
import { runReplay, type ReplayRun } from "./run.js";
import type { ReplayDivergence, ReplayRecord, ReplayRules } from "./types.js";

export interface ExportPlayerReplayOptions {
  /** Stop before applying `inputs[until]`, as `runReplay`'s `untilInput`; the match is then ended. */
  until?: number;
  stopOnDivergence?: boolean;
  /** Called once the record's inputs have run, before the export ends the match. */
  inspect?: (run: ReplayRun) => void;
}

export interface ExportedPlayerReplay {
  /** The gzipped `MatchReplay` JSON, as the room's replay download carries it. */
  file: Buffer;
  frames: number;
  divergences: ReplayDivergence[];
  /** "surrender" when the record (or `until`) stopped before the game was over. */
  endedBy: "recording" | "surrender";
}

const FRAME_MS = 1_000;

/**
 * Re-execute a record and write it as the owner's player replay file, the file the web viewer opens
 * (Profile → Replays → Open file).
 *
 * The frames come from the room's own `ReplayRecording`, captured where the room captures them:
 * at every batch close, from the match start on. The viewer only opens finished games, so a run
 * that stops before the end (a cut log, or `until`) is ended by seat 0 surrendering, through the
 * same batch path, and seat 1 wins. Both hands are visible, as in a participant's download.
 */
export async function exportPlayerReplay(
  record: ReplayRecord,
  options: ExportPlayerReplayOptions = {},
): Promise<ExportedPlayerReplay> {
  const recording = new ReplayRecording(0);
  let frames = 0;
  let frameAt = 0;
  let started = false;
  let recordedThrough = -1;
  const requests = new Map<string, DecisionRequest>();
  const onBatch = (state: GameState, events: SequencedServerEvent[], lastInputIndex: number) => {
    // The room creates its recording on `matchStarted`, so earlier events and batches are left out.
    if (!started) {
      const start = events.findIndex((event) => event.kind === "matchStarted");
      if (start < 0) return;
      started = true;
      events = events.slice(start);
    }
    for (const input of record.inputs.slice(recordedThrough + 1, lastInputIndex + 1)) {
      if (input.kind !== "intent" || input.ok === false) continue;
      if (isReplayActionAnswer(input.intent)) recording.recordAction(input.seat, input.intent);
      if (input.intent.type !== "respondDecision") continue;
      const request = requests.get(input.intent.decisionId);
      if (request) recording.recordDecision({ request, response: input.intent.response });
    }
    recordedThrough = Math.max(recordedThrough, lastInputIndex);
    frames += 1;
    const recordedAt = record.inputs[lastInputIndex]?.atMs;
    frameAt = recordedAt === undefined ? frameAt + FRAME_MS : Math.max(frameAt + 1, recordedAt);
    recording.capture(state, events, frameAt);
  };

  const run = await runReplay(record, {
    ...(options.until !== undefined ? { untilInput: options.until } : {}),
    stopOnDivergence: options.stopOnDivergence,
    onBatch,
    onDecision: (request) => requests.set(request.decisionId, request),
  });
  let endedBy: ExportedPlayerReplay["endedBy"] = "recording";
  try {
    options.inspect?.(run);
    if (!run.state.gameOver) {
      if (!started) throw new Error("The replay never started a match, so there is nothing for the viewer to show.");
      const result = await run.applyIntent(0, { type: "surrender" });
      if (!result.ok || !run.state.gameOver)
        throw new Error(
          `Could not end the match for the viewer: surrender ${result.ok ? "did not end it" : `was refused (${result.reason})`}.`,
        );
      endedBy = "surrender";
    }
  } finally {
    run.releaseCustomBuilds();
  }

  const replay = recording.participantFile(replayMode(record.rules), 0, frameAt);
  if (!replay)
    throw new Error(
      recording.exceededLimit
        ? "The match is too long for a replay file (the recording exceeded its size or frame limit)."
        : "The recording did not reach the end of the match.",
    );
  return {
    file: gzipSync(replay.json),
    frames: replay.summary.frameCount,
    divergences: run.divergences,
    endedBy,
  };
}

/** The room's `replayMode()` for the rules a record carries; room kinds it does not carry play as casual. */
function replayMode(rules: ReplayRules): ReplaySummary["mode"] {
  if (rules.customBuild) {
    return "custom";
  }
  if (rules.gameMode === GameMode.MANUAL.value) {
    return GameMode.MANUAL.value;
  }
  if (rules.unlimited) return "unlimited";
  return rules.betaBattle ? "beta" : "casual";
}
