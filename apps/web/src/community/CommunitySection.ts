export const CommunitySection = {
  DECKS: { name: "DECKS", value: "decks" },
  CUSTOM: { name: "CUSTOM", value: "custom" },
  META: { name: "META", value: "meta" },
  ROADMAP: { name: "ROADMAP", value: "roadmap" },
  BUGS: { name: "BUGS", value: "bugs" },
  IDEAS: { name: "IDEAS", value: "ideas" },
} as const;
export type CommunitySection = (typeof CommunitySection)[keyof typeof CommunitySection]["value"];
