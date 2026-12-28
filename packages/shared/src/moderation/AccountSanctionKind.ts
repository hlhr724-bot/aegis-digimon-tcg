export const AccountSanctionKind = {
  MUTE: { name: "MUTE", value: "mute", labelKey: "moderation.kind.mute" },
  SUSPENSION: { name: "SUSPENSION", value: "suspension", labelKey: "moderation.kind.suspension" },
} as const;

export type AccountSanctionKind = (typeof AccountSanctionKind)[keyof typeof AccountSanctionKind]["value"];
