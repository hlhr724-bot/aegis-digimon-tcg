import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { CUSTOM_QUEUE_ANY } from "@aegis/shared/customCards/customQueueAny";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { formatCustomBuildReferences } from "@aegis/shared/customCards/formatCustomBuildReferences";
import { parseCustomBuildReference } from "@aegis/shared/customCards/parseCustomBuildReference";
import { parseCustomBuildReferences } from "@aegis/shared/customCards/parseCustomBuildReferences";
import type { Seat } from "@aegis/shared/schema/enums";
import type { Account, AccountStore } from "#api/accounts/AccountStore";
import { CustomBuildStore } from "#api/customCards/CustomBuildStore";
import { acquireCustomBuild } from "#api/engine/customCards/acquireCustomBuild";
import { logError } from "#api/logger";
import type { RoomCreateOptions } from "#api/rooms/AegisRoom";
import { CustomRoomRefusal } from "#api/rooms/customMatch/CustomRoomRefusal";
import { getCustomRoomRefusal } from "#api/rooms/customMatch/getCustomRoomRefusal";
import { parseCustomQueue } from "#api/rooms/customMatch/parseCustomQueue";
import { refuseJoin } from "#api/rooms/refuseJoin";
import { CasualSeries } from "#api/rooms/series/CasualSeries";

type RoomParams = { accounts: AccountStore; roomId: string; playMode: CustomPlayMode; closeRoom: () => void };
type OpenParams = RoomParams & { roomName: string; options: RoomCreateOptions };
type MatchParams = RoomParams & { builds: CustomBuildReference[]; isOpenQueue: boolean };
type Creator = { accountId: string | undefined; customBuild: unknown; customQueue: string | undefined };
type JoinOptions = { customBuild?: unknown; customQueue?: unknown };
type Player = Pick<Account, "id" | "isAdmin"> | undefined;
type AdmitParams = { sessionId: string; account: Player; customBuild: unknown };
type HoldParams = { holder: string; account: Player; build: CustomBuildReference };
type SeatParams = { seat: Seat; customBuild?: string };

export class CustomRoomMatch {
  readonly builds: CustomBuildReference[];
  readonly #room: RoomParams;
  readonly #isOpenQueue: boolean;
  readonly #seatBuilds: [CustomBuildReference | undefined, CustomBuildReference | undefined];
  readonly #releases = new Map<string, () => void>();
  #isReleased = false;

  private constructor({ builds, isOpenQueue, ...room }: MatchParams) {
    this.builds = builds;
    this.#room = room;
    this.#isOpenQueue = isOpenQueue;
    this.#seatBuilds = isOpenQueue ? [undefined, undefined] : [builds[0], builds[1] ?? builds[0]];
  }

  static async open({ roomName, options, ...room }: OpenParams): Promise<CustomRoomMatch> {
    const { accounts, roomId } = room;
    const { accountId, customBuild, customQueue } = await readCreator({ accounts, roomName, options });
    const builds = parseCustomBuildReferences(customBuild);
    if (builds.length === 0) {
      return refuseJoin({ roomId, reason: CustomRoomRefusal.BUILD_NOT_FOUND.value, accountId });
    }
    if (customQueue === undefined) {
      return refuseJoin({ roomId, reason: CustomRoomRefusal.BUILD_MISMATCH.value, accountId });
    }
    const isOpenQueue = room.playMode === CustomPlayMode.QUEUE.value && customQueue === CUSTOM_QUEUE_ANY;
    const match = new CustomRoomMatch({ ...room, builds, isOpenQueue });
    const account = accountId === undefined ? undefined : await accounts.account(accountId);
    try {
      for (const build of [...builds]) {
        await match.#hold({ holder: formatCustomBuildReference(build), account, build });
      }
    } catch (error) {
      match.release();
      throw error;
    }
    return match;
  }

  get reference(): string {
    return formatCustomBuildReferences(this.builds);
  }

  accepts(options: JoinOptions): boolean {
    if (this.#room.playMode !== CustomPlayMode.QUEUE.value) {
      return options.customBuild === this.reference;
    }
    return parseCustomQueue(options) === (this.#isOpenQueue ? CUSTOM_QUEUE_ANY : this.reference);
  }

  async admit(joiner: AdmitParams): Promise<void> {
    try {
      await this.#admitPlayer(joiner);
    } catch (error) {
      if (this.#room.playMode === CustomPlayMode.QUEUE.value && (await this.#hasUnplayableSeat())) {
        this.#room.closeRoom();
      }
      throw error;
    }
  }

  async #admitPlayer({ sessionId, account, customBuild }: AdmitParams): Promise<void> {
    const { roomId } = this.#room;
    const build = parseCustomBuildReference(customBuild);
    if (build === undefined) {
      return refuseJoin({ roomId, reason: CustomRoomRefusal.BUILD_NOT_FOUND.value, accountId: account?.id });
    }
    await this.#hold({ holder: sessionId, account, build });
    const refusal = await this.getRefusal(account);
    if (refusal) {
      refuseJoin({ roomId, reason: refusal, accountId: account?.id });
    }
  }

  async getRefusal(account: Player): Promise<CustomRoomRefusal | undefined> {
    const { accounts, playMode } = this.#room;
    for (const build of new Set(this.#seatBuilds)) {
      const refusal = build && (await getCustomRoomRefusal({ accounts, account, build, playMode }));
      if (refusal) {
        return refusal;
      }
    }
    return undefined;
  }

  async #hasUnplayableSeat(): Promise<boolean> {
    const { accounts, playMode } = this.#room;
    const store = new CustomBuildStore(accounts);
    for (const reference of new Set(this.#seatBuilds)) {
      if (reference && !(await store.getRoomSet({ reference, accountId: null, playMode }))?.isAllowed) {
        return true;
      }
    }
    return false;
  }

  getSeatBuild(seat: Seat): CustomBuildReference | undefined {
    return this.#seatBuilds[seat];
  }

  setSeatBuild({ seat, customBuild }: SeatParams): void {
    if (!this.#isOpenQueue) {
      return;
    }
    this.#seatBuilds[seat] = parseCustomBuildReference(customBuild);
    const seated = this.#seatBuilds.filter((build) => build !== undefined);
    if (seated.length > 0) {
      for (const reference of this.builds) {
        this.releasePlayer(formatCustomBuildReference(reference));
      }
      this.builds.splice(0, this.builds.length, ...parseCustomBuildReferences(formatCustomBuildReferences(seated)));
    }
  }

  async markPlayed(): Promise<void> {
    const store = new CustomBuildStore(this.#room.accounts);
    const setIds = new Set(this.builds.map(({ setId }) => setId));
    await Promise.all([...setIds].map((setId) => store.markPlayed({ setId })));
  }

  releasePlayer(sessionId: string): void {
    this.#releases.get(sessionId)?.();
    this.#releases.delete(sessionId);
  }

  release(): void {
    this.#isReleased = true;
    for (const release of this.#releases.values()) {
      release();
    }
    this.#releases.clear();
  }

  async #hold({ holder, account, build }: HoldParams): Promise<void> {
    const { accounts, roomId, playMode } = this.#room;
    const accountId = account?.id;
    const refusal = await getCustomRoomRefusal({ accounts, account, build, playMode });
    if (refusal) {
      return refuseJoin({ roomId, reason: refusal, accountId });
    }
    const payload = await new CustomBuildStore(accounts).loadPayload(build);
    if (payload === undefined) {
      return refuseJoin({ roomId, reason: CustomRoomRefusal.BUILD_NOT_FOUND.value, accountId });
    }
    if (this.#isReleased) {
      return refuseJoin({ roomId, reason: CustomRoomRefusal.BUILD_NOT_LOADED.value, accountId });
    }
    const acquisition = acquireCustomBuild(payload);
    if (!acquisition.isLoaded) {
      logError("[custom-cards] a room could not load its build", { roomId, build, refusal: acquisition });
      return refuseJoin({ roomId, reason: CustomRoomRefusal.BUILD_NOT_LOADED.value, accountId });
    }
    this.releasePlayer(holder);
    this.#releases.set(holder, acquisition.release);
  }
}

async function readCreator({
  accounts,
  roomName,
  options,
}: Pick<OpenParams, "accounts" | "roomName" | "options">): Promise<Creator> {
  if (options.seriesId === undefined && options.seriesNonce === undefined) {
    return {
      accountId: await accounts.getRoomTicketAccountId(options.authTicket),
      customBuild: parseCustomBuildReference(options.customBuild) && options.customBuild,
      customQueue: options.private || options.botRoom ? CUSTOM_QUEUE_ANY : parseCustomQueue(options),
    };
  }
  const record = await CasualSeries.loadContinuation(roomName, options);
  return {
    accountId: record?.seats[0].accountId,
    customBuild: record?.customBuild,
    customQueue: record?.customBuild,
  };
}
