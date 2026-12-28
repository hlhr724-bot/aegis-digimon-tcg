import type { AccountSanctionKind } from "#shared/moderation/AccountSanctionKind";

export type AccountSanction = {
  kind: AccountSanctionKind;
  reason: string;
  createdAt: number;
  expiresAt: number | null;
};
