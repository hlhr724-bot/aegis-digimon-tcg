export const SaveState = {
  NEW: { name: "NEW", value: "new", labelKey: "customCards.editor.save.new" },
  UNSAVED: { name: "UNSAVED", value: "unsaved", labelKey: "customCards.editor.save.unsaved" },
  SAVING: { name: "SAVING", value: "saving", labelKey: "customCards.editor.save.saving" },
  SAVED: { name: "SAVED", value: "saved", labelKey: "customCards.editor.save.saved" },
  FAILED: { name: "FAILED", value: "failed", labelKey: "customCards.editor.save.failed" },
} as const;

export type SaveState = (typeof SaveState)[keyof typeof SaveState]["value"];
