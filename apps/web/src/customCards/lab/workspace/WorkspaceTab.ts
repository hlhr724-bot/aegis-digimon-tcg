export const WorkspaceTab = {
  CARDS: { name: "CARDS", value: "cards" },
  DECKS: { name: "DECKS", value: "decks" },
  KEYWORDS: { name: "KEYWORDS", value: "keywords" },
  VERSIONS: { name: "VERSIONS", value: "versions" },
  ABOUT: { name: "ABOUT", value: "about" },
} as const;

export type WorkspaceTab = (typeof WorkspaceTab)[keyof typeof WorkspaceTab]["value"];
