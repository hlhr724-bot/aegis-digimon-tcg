export const CustomMatchRefusal = {
  NOT_AVAILABLE: {
    name: "NOT_AVAILABLE",
    value: "custom_cards_not_available",
    titleKey: "customCards.refusal.notAvailableTitle",
    messageKey: "customCards.refusal.notAvailable",
  },
  BUILD_NOT_FOUND: {
    name: "BUILD_NOT_FOUND",
    value: "custom_build_not_found",
    titleKey: "customCards.refusal.notFoundTitle",
    messageKey: "customCards.refusal.notFound",
  },
  BUILD_NOT_ALLOWED: {
    name: "BUILD_NOT_ALLOWED",
    value: "custom_build_not_allowed",
    titleKey: "customCards.refusal.notAllowedTitle",
    messageKey: "customCards.refusal.notAllowed",
  },
  BUILD_MISMATCH: {
    name: "BUILD_MISMATCH",
    value: "custom_build_mismatch",
    titleKey: "customCards.refusal.mismatchTitle",
    messageKey: "customCards.refusal.mismatch",
  },
  BUILD_NOT_LOADED: {
    name: "BUILD_NOT_LOADED",
    value: "custom_build_not_loaded",
    titleKey: "customCards.refusal.notLoadedTitle",
    messageKey: "customCards.refusal.notLoaded",
  },
} as const;

export type CustomMatchRefusal = (typeof CustomMatchRefusal)[keyof typeof CustomMatchRefusal]["value"];
