export const CustomSetVisibility = {
  DRAFT: { name: "DRAFT", value: "draft" },
  UNLISTED: { name: "UNLISTED", value: "unlisted" },
  LISTED: { name: "LISTED", value: "listed" },
} as const;

export type CustomSetVisibility = (typeof CustomSetVisibility)[keyof typeof CustomSetVisibility]["value"];
