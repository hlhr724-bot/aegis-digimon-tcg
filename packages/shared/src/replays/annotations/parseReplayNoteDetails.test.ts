import { describe, expect, it } from "vitest";
import { parseReplayNoteDetails } from "#shared/replays/annotations/parseReplayNoteDetails";
import {
  MAX_REPLAY_FRAME_INDEX,
  REPLAY_NOTE_TITLE_MAX_LENGTH,
} from "#shared/replays/annotations/replayAnnotationLimits";

describe("replay note details", () => {
  it("treats missing details as a plain note", () => {
    expect(parseReplayNoteDetails({ input: {}, frameIndex: 3 })).toEqual({
      title: null,
      category: null,
      endFrameIndex: null,
    });
  });

  it("cleans the title into one line and turns a blank title into none", () => {
    expect(parseReplayNoteDetails({ input: { title: "  Big \n\n combo " }, frameIndex: 3 })?.title).toBe("Big combo");
    expect(parseReplayNoteDetails({ input: { title: "   " }, frameIndex: 3 })?.title).toBeNull();
  });

  it("keeps details an edit leaves out and clears the ones it sends as null", () => {
    const current = { title: "Combo", category: "combo", endFrameIndex: 9 } as const;
    expect(parseReplayNoteDetails({ input: { category: null }, frameIndex: 3, current })).toEqual({
      ...current,
      category: null,
    });
  });

  it.each([
    { title: 4 },
    { title: "a".repeat(REPLAY_NOTE_TITLE_MAX_LENGTH + 1) },
    { category: "constructor" },
    { category: 1 },
    { endFrameIndex: 3 },
    { endFrameIndex: 2 },
    { endFrameIndex: 4.5 },
    { endFrameIndex: "8" },
    { endFrameIndex: MAX_REPLAY_FRAME_INDEX + 1 },
  ])("refuses %j for a note at frame 3", (input) => {
    expect(parseReplayNoteDetails({ input, frameIndex: 3 })).toBeUndefined();
  });
});
