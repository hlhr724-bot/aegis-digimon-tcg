export const WorkspaceDialog = {
  PASTE_CARDS: { name: "PASTE_CARDS", value: "paste_cards" },
  PUBLISH: { name: "PUBLISH", value: "publish" },
  SHARE: { name: "SHARE", value: "share" },
  TEST_BLOCKED: { name: "TEST_BLOCKED", value: "test_blocked" },
} as const;

export type WorkspaceDialog = (typeof WorkspaceDialog)[keyof typeof WorkspaceDialog]["value"];
