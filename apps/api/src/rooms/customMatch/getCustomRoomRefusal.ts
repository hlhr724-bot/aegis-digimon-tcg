import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { Account, AccountStore } from "#api/accounts/AccountStore";
import { canUseCustomCards } from "#api/customCards/canUseCustomCards";
import { CustomBuildStore } from "#api/customCards/CustomBuildStore";
import { CustomRoomRefusal } from "#api/rooms/customMatch/CustomRoomRefusal";

type Params = {
  accounts: AccountStore;
  account: Pick<Account, "id" | "isAdmin" | "roles"> | undefined;
  build: CustomBuildReference;
  playMode: CustomPlayMode;
};

export async function getCustomRoomRefusal({
  accounts,
  account,
  build,
  playMode,
}: Params): Promise<CustomRoomRefusal | undefined> {
  if (!canUseCustomCards(account)) {
    return CustomRoomRefusal.NOT_AVAILABLE.value;
  }
  const roomSet = await new CustomBuildStore(accounts).getRoomSet({
    reference: build,
    accountId: account?.id ?? null,
    playMode,
  });
  if (roomSet === undefined) {
    return CustomRoomRefusal.BUILD_NOT_FOUND.value;
  }
  return roomSet.isAllowed ? undefined : CustomRoomRefusal.BUILD_NOT_ALLOWED.value;
}
