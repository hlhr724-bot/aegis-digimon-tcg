export const ScriptPlaceKind = {
  EFFECT: { name: "EFFECT", value: "effect" },
  ACTION: { name: "ACTION", value: "action" },
  CARDS: { name: "CARDS", value: "cards" },
} as const;

export type ScriptPlaceKind = (typeof ScriptPlaceKind)[keyof typeof ScriptPlaceKind]["value"];
