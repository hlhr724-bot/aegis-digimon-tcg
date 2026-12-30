import { createHash } from "node:crypto";
import { setImmediate } from "node:timers/promises";
import type {
  CreateCustomBuildRequest,
  CreateCustomBuildResponse,
  CustomBuildPayload,
  CustomBuildResponse,
  CustomBuildSummary,
  CustomRoomSet,
} from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomBuildKeyword } from "@aegis/shared/customCards/CustomKeywordContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { CustomSetCard, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { getCustomScriptRules } from "@aegis/shared/customCards/getCustomScriptRules";
import { resolveCustomDeck } from "@aegis/shared/customCards/resolveCustomDeck";
import { isScriptedCustomCard } from "@aegis/shared/customCards/isScriptedCustomCard";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { Account, AccountStore } from "#api/accounts/AccountStore";
import type { Queryable } from "#api/db/migrator";
import { buildCustomCardDefinitions } from "@aegis/shared/customCards/buildCustomCardDefinitions";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { customStorageLimits } from "#api/customCards/customStorageLimits";
import { getCustomCardColors } from "#api/customCards/getCustomCardColors";
import { getCustomPublishBlockers } from "#api/customCards/getCustomPublishBlockers";
import { getNextCustomBuild } from "#api/customCards/getNextCustomBuild";
import { readOwnCustomSet } from "#api/customCards/readOwnCustomSet";
import { requireAllowedCustomText } from "#api/customCards/requireAllowedCustomText";
import { reviewCustomCard } from "#api/customCards/reviewCustomCard";
import { reviewCustomKeyword } from "#api/customCards/reviewCustomKeyword";
import { runCustomCardsTransaction } from "#api/customCards/runCustomCardsTransaction";

type CreateParams = { accountId: string; setId: string; request: CreateCustomBuildRequest };
type ReviewedCard = CustomSetCard & { compiled: CompiledCard | null };
type ReviewedSet = Omit<OwnCustomSet, "cards" | "keywords"> & {
  cards: ReviewedCard[];
  keywords: CustomBuildKeyword[];
};
type PayloadParams = { set: ReviewedSet; kind: CustomBuildKind; database: Queryable };
type SaveParams = PayloadParams & { payload: CustomBuildPayload; notes: string; contentHash: string };
type ReadParams = { reference: CustomBuildReference; viewer: Pick<Account, "id" | "isAdmin"> | undefined };
type RoomParams = { reference: CustomBuildReference; accountId: string | null; playMode: CustomPlayMode };
type BuildRow = {
  account_id: string;
  moderation_state: CustomSetModerationState;
  deleted_at: string | null;
  visibility: CustomSetVisibility;
  kind: CustomBuildKind;
  version: number | null;
  card_count: number;
  manual_count: number;
  byte_size: number;
  payload: string;
  icon_image_hash: string | null;
};

export class CustomBuildStore {
  constructor(private readonly accounts: AccountStore) {}

  async create({ accountId, setId, request }: CreateParams): Promise<CreateCustomBuildResponse> {
    return runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const draft = await readOwnCustomSet({ database, accountId, setId });
        if (request.kind === CustomBuildKind.PUBLISHED.value && request.expectedUpdatedAt !== draft.updatedAt) {
          throw new CustomCardsFailure(CustomCardsError.SET_CHANGED.value);
        }
        requireAllowedCustomText([
          draft.setCode,
          draft.name,
          draft.description,
          request.notes,
          ...draft.showcaseDecks.map(({ name }) => name),
        ]);
        const set = { ...draft, keywords: draft.keywords.map(reviewCustomKeyword), cards: await reviewCards(draft) };
        const blockers = getCustomPublishBlockers(set);
        if (blockers.length > 0) {
          return { ok: false, blockers };
        }
        const contentHash = hashContent(set);
        const latest = request.kind === CustomBuildKind.PREVIEW.value ? set.builds[0] : set.latestBuild;
        if (latest) {
          const { rows } = await database.query(
            "SELECT 1 FROM custom_set_builds WHERE set_id=$1 AND build=$2 AND content_hash=$3",
            [setId, latest.build, contentHash],
          );
          if (rows.length > 0) {
            if (request.kind === CustomBuildKind.PUBLISHED.value && set.updatedAt > latest.createdAt) {
              await database.query("UPDATE custom_sets SET updated_at=$2 WHERE id=$1", [setId, latest.createdAt]);
            }
            return { ok: true, build: latest };
          }
        }
        if (getNextCustomBuild(set) > customCardLimits.buildNumberMax) {
          throw new CustomCardsFailure(CustomCardsError.LIMIT_REACHED.value);
        }
        const payload = await buildPayload({ set, kind: request.kind, database });
        const build = await saveBuild({
          set,
          kind: request.kind,
          notes: request.notes,
          payload,
          contentHash,
          database,
        });
        return { ok: true, build };
      },
    });
  }

  async read({ reference, viewer }: ReadParams): Promise<CustomBuildResponse> {
    const row = await this.findBuild(reference);
    const isOwner = row !== undefined && viewer?.id === row.account_id;
    if (row === undefined || !canReadBuild({ row, isOwner, isAdmin: viewer?.isAdmin === true })) {
      throw new CustomCardsFailure(CustomCardsError.BUILD_NOT_FOUND.value);
    }
    return { ...(JSON.parse(row.payload) as CustomBuildPayload), iconImageHash: row.icon_image_hash };
  }

  async loadPayload(reference: CustomBuildReference): Promise<CustomBuildPayload | undefined> {
    const row = await this.findBuild(reference);
    return row === undefined ? undefined : (JSON.parse(row.payload) as CustomBuildPayload);
  }

  async getRoomSet({
    reference,
    accountId,
    playMode,
  }: RoomParams): Promise<{ set: CustomRoomSet; isAllowed: boolean } | undefined> {
    const row = await this.findBuild(reference);
    if (row === undefined) {
      return undefined;
    }
    const { name, authorName } = JSON.parse(row.payload) as CustomBuildPayload;
    const isAvailable = row.deleted_at === null && row.moderation_state === CustomSetModerationState.OK.value;
    const isPublished =
      row.kind === CustomBuildKind.PUBLISHED.value && row.visibility !== CustomSetVisibility.DRAFT.value;
    const isOwnBotMatch = accountId === row.account_id && playMode === CustomPlayMode.BOT.value;
    return {
      set: {
        setId: reference.setId,
        build: reference.build,
        version: row.version,
        name,
        authorName,
        cardCount: row.card_count,
        manualCount: row.manual_count,
        byteSize: row.byte_size,
      },
      isAllowed: isAvailable && (isPublished || isOwnBotMatch),
    };
  }

  async markPlayed({ setId, playedAt = Date.now() }: { setId: string; playedAt?: number }): Promise<void> {
    await this.accounts.ensureReady();
    await this.accounts.pool.query(
      "UPDATE custom_sets SET last_played_at=$2 WHERE id=$1 AND (last_played_at IS NULL OR last_played_at<$2)",
      [setId, playedAt],
    );
  }

  private async findBuild({ setId, build }: CustomBuildReference): Promise<BuildRow | undefined> {
    await this.accounts.ensureReady();
    const { rows } = await this.accounts.pool.query<BuildRow>(
      `SELECT s.account_id, s.moderation_state, s.deleted_at, s.visibility, s.icon_image_hash, b.kind, b.version, b.card_count, b.manual_count,
         b.byte_size, b.payload
       FROM custom_set_builds b JOIN custom_sets s ON s.id=b.set_id WHERE b.set_id=$1 AND b.build=$2`,
      [setId, build],
    );
    return rows[0];
  }
}

async function reviewCards({ cards, keywords }: Pick<OwnCustomSet, "cards" | "keywords">): Promise<ReviewedCard[]> {
  const rules = getCustomScriptRules({ keywords });
  const reviewed: ReviewedCard[] = [];
  for (const card of cards) {
    await setImmediate();
    reviewed.push({ ...card, ...reviewCustomCard({ ...card, rules }) });
  }
  return reviewed;
}

function hashContent({ setCode, name, cards, showcaseDecks, keywords }: ReviewedSet): string {
  const content = {
    setCode,
    name,
    cards: cards.map(({ cardNumber, facts, faceImageHash, compiled }) => ({
      cardNumber,
      facts,
      faceImageHash,
      compiled,
    })),
    showcaseDecks,
    ...(keywords.length > 0 && { keywords }),
  };
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

async function buildPayload({ set, kind, database }: PayloadParams): Promise<CustomBuildPayload> {
  const customBuild = { setId: set.setId, build: getNextCustomBuild(set) };
  const definitions = buildCustomCardDefinitions({ ...set, customBuild });
  const cardNumbers = new Set(set.cards.map(({ cardNumber }) => cardNumber));
  const payload: CustomBuildPayload = {
    ...customBuild,
    kind,
    version: kind === CustomBuildKind.PUBLISHED.value ? (set.latestBuild?.version ?? 0) + 1 : null,
    setCode: set.setCode,
    name: set.name,
    authorName: set.authorName,
    cards: set.cards.map(({ compiled }, index) => {
      const definition = definitions[index]!;
      return { definition, compiled: definition.custom.isScripted ? compiled : null };
    }),
    showcaseDecks: set.showcaseDecks.map((deck) => {
      const { mainDeck, eggDeck } = resolveCustomDeck({ deck, customBuild, cardNumbers });
      return { deckId: deck.deckId, name: deck.name, mainDeck, eggDeck };
    }),
    ...(set.keywords.length > 0 && { keywords: set.keywords }),
    byteSize: 0,
  };
  const { rows } = await database.query<{ total: string | null }>(
    `SELECT sum(byte_size) AS total FROM custom_images
     WHERE hash IN (SELECT face_image_hash FROM custom_set_cards WHERE set_id=$1)`,
    [set.setId],
  );
  return { ...payload, byteSize: Buffer.byteLength(JSON.stringify(payload)) + Number(rows[0]?.total ?? 0) };
}

async function saveBuild({
  set,
  kind,
  notes,
  payload,
  contentHash,
  database,
}: SaveParams): Promise<CustomBuildSummary> {
  const { setId, build, version, byteSize } = payload;
  const summary: CustomBuildSummary = {
    setId,
    build,
    kind,
    version,
    notes,
    cardCount: set.cards.length,
    manualCount: set.cards.filter((card) => !isScriptedCustomCard(card)).length,
    byteSize,
    createdAt: Math.max(Date.now(), set.updatedAt),
  };
  await database.query(
    `INSERT INTO custom_set_builds
       (set_id, build, kind, version, notes, card_count, manual_count, byte_size, colors, content_hash, payload, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [
      setId,
      build,
      kind,
      version,
      notes,
      summary.cardCount,
      summary.manualCount,
      byteSize,
      JSON.stringify(getCustomCardColors(set.cards)),
      contentHash,
      JSON.stringify(payload),
      summary.createdAt,
    ],
  );
  if (kind === CustomBuildKind.PUBLISHED.value) {
    await publishBuild({ set, build, database });
  } else {
    await deleteOldPreviews({ set, database });
  }
  return summary;
}

async function publishBuild({ set, build, database }: Omit<PayloadParams, "kind"> & { build: number }): Promise<void> {
  await database.query(
    `INSERT INTO custom_published_images (hash, set_id)
     SELECT hash, $1::text FROM custom_images
     WHERE hash IN (SELECT face_image_hash FROM custom_set_cards WHERE set_id=$1::text)
     ON CONFLICT (hash, set_id) DO NOTHING`,
    [set.setId],
  );
  await database.query("UPDATE custom_sets SET published_build=$2 WHERE id=$1", [set.setId, build]);
  if (set.latestBuild === null) {
    await database.query("UPDATE custom_sets SET visibility=$2 WHERE id=$1 AND visibility=$3", [
      set.setId,
      CustomSetVisibility.UNLISTED.value,
      CustomSetVisibility.DRAFT.value,
    ]);
  }
}

async function deleteOldPreviews({ set, database }: Omit<PayloadParams, "kind">): Promise<void> {
  const previews = set.builds.filter(({ kind }) => kind === CustomBuildKind.PREVIEW.value);
  const newestToDelete = previews[customStorageLimits.previewBuildsPerSet - 1];
  if (newestToDelete !== undefined) {
    await database.query("DELETE FROM custom_set_builds WHERE set_id=$1 AND kind=$3 AND build<=$2", [
      set.setId,
      newestToDelete.build,
      CustomBuildKind.PREVIEW.value,
    ]);
  }
}

function canReadBuild({ row, isOwner, isAdmin }: { row: BuildRow; isOwner: boolean; isAdmin: boolean }): boolean {
  if (row.kind === CustomBuildKind.PREVIEW.value) {
    return isOwner && row.deleted_at === null;
  }
  return (
    isOwner ||
    isAdmin ||
    (row.moderation_state === CustomSetModerationState.OK.value && row.visibility !== CustomSetVisibility.DRAFT.value)
  );
}
