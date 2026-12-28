export const ChatRefusalReason = {
  SIGN_IN_REQUIRED: { name: "SIGN_IN_REQUIRED", value: "sign_in_required" },
  SILENCED: { name: "SILENCED", value: "silenced" },
} as const;

export type ChatRefusalReason = (typeof ChatRefusalReason)[keyof typeof ChatRefusalReason]["value"];
