export const EditorStep = {
  DETAILS: { name: "DETAILS", value: "details", labelKey: "customCards.editor.step.details" },
  ART: { name: "ART", value: "art", labelKey: "customCards.editor.step.art" },
  EFFECTS: { name: "EFFECTS", value: "effects", labelKey: "customCards.editor.step.effects" },
  CHECK: { name: "CHECK", value: "check", labelKey: "customCards.editor.step.check" },
} as const;

export type EditorStep = (typeof EditorStep)[keyof typeof EditorStep]["value"];
