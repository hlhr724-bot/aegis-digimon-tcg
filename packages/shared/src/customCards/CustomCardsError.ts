export const CustomCardsError = {
  NOT_AVAILABLE: { name: "NOT_AVAILABLE", value: "not_available" },
  INVALID_REQUEST: { name: "INVALID_REQUEST", value: "invalid_request" },
  INVALID_FACTS: { name: "INVALID_FACTS", value: "invalid_facts" },
  SET_NOT_FOUND: { name: "SET_NOT_FOUND", value: "set_not_found" },
  CARD_CHANGED: { name: "CARD_CHANGED", value: "card_changed" },
  CARD_NOT_FOUND: { name: "CARD_NOT_FOUND", value: "card_not_found" },
  DECK_NOT_FOUND: { name: "DECK_NOT_FOUND", value: "deck_not_found" },
  BUILD_NOT_FOUND: { name: "BUILD_NOT_FOUND", value: "build_not_found" },
  IMAGE_NOT_FOUND: { name: "IMAGE_NOT_FOUND", value: "image_not_found" },
  LIMIT_REACHED: { name: "LIMIT_REACHED", value: "limit_reached" },
  NAME_NOT_ALLOWED: { name: "NAME_NOT_ALLOWED", value: "name_not_allowed" },
  SET_CHANGED: { name: "SET_CHANGED", value: "set_changed" },
  SET_CODE_LOCKED: { name: "SET_CODE_LOCKED", value: "set_code_locked" },
  SET_BLOCKED: { name: "SET_BLOCKED", value: "set_blocked" },
  INVALID_IMAGE: { name: "INVALID_IMAGE", value: "invalid_image" },
  IMAGE_TOO_LARGE: { name: "IMAGE_TOO_LARGE", value: "image_too_large" },
  SCRIPT_TOO_LARGE: { name: "SCRIPT_TOO_LARGE", value: "script_too_large" },
  NOT_PUBLISHED: { name: "NOT_PUBLISHED", value: "not_published" },
  OWN_SET: { name: "OWN_SET", value: "own_set" },
  REPORTS_CHANGED: { name: "REPORTS_CHANGED", value: "reports_changed" },
} as const;

export type CustomCardsError = (typeof CustomCardsError)[keyof typeof CustomCardsError]["value"];
