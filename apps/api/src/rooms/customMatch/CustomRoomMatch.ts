import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { parseCustomBuildReference } from "@aegis/shared/customCards/parseCustomBuildReference";
import type { Account, AccountStore } from "#api/accounts/AccountStore";
import { CustomBuildStore } from "#api/customCards/CustomBuildStore";
import { acquireCustomBuild } from "#api/engine/customCards/acquireCustomBuild";
import { logError } from "#api/logger";
import type { RoomCreateOptions } from "#api/rooms/AegisRoom";
import { CustomRoomRefusal } from "#api/rooms/customMatch/CustomRoomRefusal";
import { getCustomRoomRefusal } from "#api/rooms/customMatch/getCustomRoomRefusal";
import { refuseJoin } from "#api/rooms/refuseJoin";
import { CasualSeries } from "#api/rooms/series/CasualSeries";

type OpenParams = {
  accounts: AccountStore;
  roomId: string;
  roomName: string;
  options: RoomCreateOptions;
  playMode: CustomPlayMode;
};
type MatchParams = {
  accounts: AccountStore;
  build: CustomBuildReference;
  playMode: CustomPlayMode;
  release: () => void;
};
type Creator = { accountId: string | undefined; reference: unknown };

export class CustomRoomMatch {
  readonly build: CustomBuildReference;
  readonly reference: string;
  readonly release: () => void;
  readonly #accounts: AccountStore;
  readonly #playMode: CustomPlayMode;

  private constructor({ accounts, build, playMode, release }: MatchParams) {
    this.build = build;
    this.reference = formatCustomBuildReference(build);
    this.release = release;
    this.#accounts = accounts;
    this.#playMode = playMode;
  }

  static async open({ accounts, roomId, roomName, options, playMode }: OpenParams): Promise<CustomRoomMatch> {
    const { accountId, reference } = await readCreator({ accounts, roomName, options });
    const account = accountId === undefined ? undefined : await accounts.account(accountId);
    const build = parseCustomBuildReference(reference);
    if (build === undefined) {
      return refuseJoin({ roomId, reason: CustomRoomRefusal.BUILD_NOT_FOUND.value, accountId });
    }
    const refusal = await getCustomRoomRefusal({ accounts, account, build, playMode });
    if (refusal) {
      return refuseJoin({ roomId, reason: refusal, accountId });
    }
    const payload = await new CustomBuildStore(accounts).loadPayload(build);
    if (payload === undefined) {
      return refuseJoin({ roomId, reason: CustomRoomRefusal.BUILD_NOT_FOUND.value, accountId });
    }
    const acquisition = acquireCustomBuild(payload);
    if (!acquisition.isLoaded) {
      logError("[custom-cards] a room could not load its build", { roomId, build, refusal: acquisition });
      return refuseJoin({ roomId, reason: CustomRoomRefusal.BUILD_NOT_LOADED.value, accountId });
    }
    return new CustomRoomMatch({ accounts, build, playMode, release: acquisition.release });
  }

  getRefusal(account: Pick<Account, "id" | "isAdmin"> | undefined): Promise<CustomRoomRefusal | undefined> {
    return getCustomRoomRefusal({ accounts: this.#accounts, account, build: this.build, playMode: this.#playMode });
  }

  markPlayed(): Promise<void> {
    return new CustomBuildStore(this.#accounts).markPlayed({ setId: this.build.setId });
  }
}

async function readCreator({
  accounts,
  roomName,
  options,
}: Pick<OpenParams, "accounts" | "roomName" | "options">): Promise<Creator> {
  if (options.seriesId === undefined && options.seriesNonce === undefined) {
    return { accountId: await accounts.getRoomTicketAccountId(options.authTicket), reference: options.customBuild };
  }
  const record = await CasualSeries.loadContinuation(roomName, options);
  return { accountId: record?.seats[0].accountId, reference: record?.customBuild };
}
