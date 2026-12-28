import { AccountSanctionKind } from "#shared/moderation/AccountSanctionKind";

export function isAccountSanctionKind(value: unknown): value is AccountSanctionKind {
  return typeof value === "string" && Object.values(AccountSanctionKind).some((kind) => kind.value === value);
}
