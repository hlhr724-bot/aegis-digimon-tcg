export const SetPageTab = {
  CARDS: { name: "CARDS", value: "cards" },
  DECKS: { name: "DECKS", value: "decks" },
  VERSIONS: { name: "VERSIONS", value: "versions" },
} as const;

export type SetPageTab = (typeof SetPageTab)[keyof typeof SetPageTab]["value"];
