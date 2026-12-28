import { MAX_REPLAY_FRAME_INDEX } from "@aegis/shared/replays/annotations/replayAnnotationLimits";

const MAX_TURN = 10_000;

type Moment = { frameIndex: number; turn: number };

function isIntegerBetween(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

export function parseReplayMoment(body: Record<string, unknown>): Moment | undefined {
  const { frameIndex, turn } = body;
  if (!isIntegerBetween(frameIndex, MAX_REPLAY_FRAME_INDEX) || !isIntegerBetween(turn, MAX_TURN)) {
    return undefined;
  }
  return { frameIndex, turn };
}
