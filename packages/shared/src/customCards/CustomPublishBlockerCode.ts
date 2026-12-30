export const CustomPublishBlockerCode = {
  NO_CARDS: { name: "NO_CARDS", value: "no_cards" },
  FACE_MISSING: { name: "FACE_MISSING", value: "face_missing" },
  ART_MISSING: { name: "ART_MISSING", value: "art_missing" },
  SCRIPT_INVALID: { name: "SCRIPT_INVALID", value: "script_invalid" },
  SHOWCASE_DECK_INVALID: { name: "SHOWCASE_DECK_INVALID", value: "showcase_deck_invalid" },
  SET_BLOCKED: { name: "SET_BLOCKED", value: "set_blocked" },
} as const;

export type CustomPublishBlockerCode =
  (typeof CustomPublishBlockerCode)[keyof typeof CustomPublishBlockerCode]["value"];
