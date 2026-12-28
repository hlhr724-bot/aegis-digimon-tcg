export const ReplayNoteCategory = {
  COMBO: { name: "COMBO", value: "combo", label: "replayAnnotations.category.combo" },
  MISPLAY: { name: "MISPLAY", value: "misplay", label: "replayAnnotations.category.misplay" },
  GOOD_PLAY: { name: "GOOD_PLAY", value: "good_play", label: "replayAnnotations.category.goodPlay" },
} as const;

export type ReplayNoteCategory = (typeof ReplayNoteCategory)[keyof typeof ReplayNoteCategory]["value"];
