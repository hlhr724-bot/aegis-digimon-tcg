export const CustomRoomRefusal = {
  NOT_AVAILABLE: { name: "NOT_AVAILABLE", value: "custom_cards_not_available" },
  BUILD_NOT_FOUND: { name: "BUILD_NOT_FOUND", value: "custom_build_not_found" },
  BUILD_NOT_ALLOWED: { name: "BUILD_NOT_ALLOWED", value: "custom_build_not_allowed" },
  BUILD_MISMATCH: { name: "BUILD_MISMATCH", value: "custom_build_mismatch" },
  BUILD_NOT_LOADED: { name: "BUILD_NOT_LOADED", value: "custom_build_not_loaded" },
} as const;

export type CustomRoomRefusal = (typeof CustomRoomRefusal)[keyof typeof CustomRoomRefusal]["value"];
