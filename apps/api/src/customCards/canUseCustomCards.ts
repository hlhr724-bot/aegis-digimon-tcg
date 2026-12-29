import { CustomCardsAudience } from "@aegis/shared/customCards/CustomCardsAudience";
import type { Account } from "#api/accounts/AccountStore";
import { getCustomCardsAudience } from "#api/customCards/getCustomCardsAudience";

export function canUseCustomCards(account: Pick<Account, "isAdmin"> | undefined): boolean {
  const audience = getCustomCardsAudience();
  return (
    audience === CustomCardsAudience.EVERYONE.value ||
    (audience === CustomCardsAudience.STAFF.value && account?.isAdmin === true)
  );
}
