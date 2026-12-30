export const UnansweredPromptState = {
  NOT_RECEIVED: { name: "NOT_RECEIVED", value: "not_received" },
  HELD_BY_ANIMATION: { name: "HELD_BY_ANIMATION", value: "held_by_animation" },
  OFF_SCREEN: { name: "OFF_SCREEN", value: "off_screen" },
  COVERED: { name: "COVERED", value: "covered" },
  BOARD_VIEW: { name: "BOARD_VIEW", value: "board_view" },
  VISIBLE: { name: "VISIBLE", value: "visible" },
} as const;

export type UnansweredPromptState = (typeof UnansweredPromptState)[keyof typeof UnansweredPromptState]["value"];
