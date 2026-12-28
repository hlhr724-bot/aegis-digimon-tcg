export const ReplayPracticeOpponent = {
  BOT: {
    name: "BOT",
    value: "bot",
    labelKey: "replay.playFromHere",
    hintKey: "replay.playFromHereHint",
  },
  BOTH_SEATS: {
    name: "BOTH_SEATS",
    value: "both-seats",
    labelKey: "replay.playBothSides",
    hintKey: "replay.playBothSidesHint",
  },
  FRIEND: {
    name: "FRIEND",
    value: "friend",
    labelKey: "replay.playWithFriend",
    hintKey: "replay.playWithFriendHint",
  },
} as const;

export type ReplayPracticeOpponent = (typeof ReplayPracticeOpponent)[keyof typeof ReplayPracticeOpponent]["value"];
