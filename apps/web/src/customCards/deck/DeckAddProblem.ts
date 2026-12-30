export const DeckAddProblem = {
  COPY_LIMIT: { name: "COPY_LIMIT", value: "copy_limit" },
  FORBIDDEN_PAIR: { name: "FORBIDDEN_PAIR", value: "forbidden_pair" },
  MAIN_DECK_FULL: { name: "MAIN_DECK_FULL", value: "main_deck_full" },
  EGG_DECK_FULL: { name: "EGG_DECK_FULL", value: "egg_deck_full" },
} as const;

export type DeckAddProblem = (typeof DeckAddProblem)[keyof typeof DeckAddProblem]["value"];
