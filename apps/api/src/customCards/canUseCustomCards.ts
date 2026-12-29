import { hasAccountCapability } from "@aegis/shared/account/hasAccountCapability";
import { CustomCardsAudience } from "@aegis/shared/customCards/CustomCardsAudience";
import type { Account } from "#api/accounts/AccountStore";
import { getCustomCardsAudience } from "#api/customCards/getCustomCardsAudience";

export function canUseCustomCards(account: Pick<Account, "isAdmin" | "roles"> | undefined): boolean {
  const audience = getCustomCardsAudience();
  return (
    audience === CustomCardsAudience.EVERYONE.value ||
    (audience === CustomCardsAudience.STAFF.value && account?.isAdmin === true) ||
    (audience === CustomCardsAudience.TESTERS.value &&
      hasAccountCapability({ roles: account?.roles ?? [], capability: "canTestCustomCards" }))
  );
}
