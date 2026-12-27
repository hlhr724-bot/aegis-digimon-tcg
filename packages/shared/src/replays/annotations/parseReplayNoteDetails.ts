import { isReplayNoteCategory } from "#shared/replays/annotations/isReplayNoteCategory";
import { normalizeReplayNoteText } from "#shared/replays/annotations/normalizeReplayNoteText";
import {
  MAX_REPLAY_FRAME_INDEX,
  REPLAY_NOTE_TITLE_MAX_LENGTH,
} from "#shared/replays/annotations/replayAnnotationLimits";
import type { ReplayNoteDetails } from "#shared/replays/annotations/ReplayNoteDetails";

type Params = { input: Record<string, unknown>; frameIndex: number; current?: ReplayNoteDetails };

function parseTitle(value: unknown): string | null | undefined {
  if (value === null) {
    return null;
  }
  if (typeof value !== "string" || value.length > REPLAY_NOTE_TITLE_MAX_LENGTH * 4) {
    return undefined;
  }
  const title = normalizeReplayNoteText(value).replace(/\n+/g, " ");
  return Array.from(title).length > REPLAY_NOTE_TITLE_MAX_LENGTH ? undefined : title || null;
}

function isSegmentEnd(value: unknown, frameIndex: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > frameIndex && value <= MAX_REPLAY_FRAME_INDEX;
}

export function parseReplayNoteDetails({ input, frameIndex, current }: Params): ReplayNoteDetails | undefined {
  const {
    title: rawTitle = current?.title ?? null,
    category = current?.category ?? null,
    endFrameIndex = current?.endFrameIndex ?? null,
  } = input;
  const title = parseTitle(rawTitle);
  if (title === undefined) {
    return undefined;
  }
  if (category !== null && !isReplayNoteCategory(category)) {
    return undefined;
  }
  if (endFrameIndex !== null && !isSegmentEnd(endFrameIndex, frameIndex)) {
    return undefined;
  }
  return { title, category, endFrameIndex };
}
