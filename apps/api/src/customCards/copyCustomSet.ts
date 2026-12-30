import { randomUUID } from "node:crypto";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomShowcaseDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import type { CustomKeyword } from "@aegis/shared/customCards/CustomKeywordContracts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import type { AccountStore } from "#api/accounts/AccountStore";
import type { Queryable } from "#api/db/migrator";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { customSetSharedCondition } from "#api/customCards/customSetSharedCondition";
import { insertCustomSet } from "#api/customCards/insertCustomSet";
import { isCustomSetCopyable } from "#api/customCards/isCustomSetCopyable";
import { readOwnCustomSet } from "#api/customCards/readOwnCustomSet";
import { requireCustomImageQuota } from "#api/customCards/requireCustomImageQuota";
import { runCustomCardsTransaction } from "#api/customCards/runCustomCardsTransaction";

type Params = { accounts: AccountStore; accountId: string; setId: string };
type SourceParams = { database: Queryable; setId: string };
type SourceSet = {
  set_code: string;
  name: string;
  description: string;
  cover_image_hash: string | null;
  icon_image_hash: string | null;
  showcase_decks: CustomShowcaseDeck[];
  keywords: CustomKeyword[];
  allows_copies: boolean;
  published_build: number;
  updated_at: string;
};

export async function copyCustomSet({ accounts, accountId, setId: sourceId }: Params): Promise<OwnCustomSet> {
  return runCustomCardsTransaction({
    accounts,
    accountId,
    work: async (database) => {
      const source = await lockSource({ database, setId: sourceId });
      const setId = await insertCustomSet({
        database,
        accountId,
        input: { setCode: source.set_code, name: source.name, description: source.description },
      });
      const now = Date.now();
      await database.query(
        `INSERT INTO custom_set_cards
           (set_id, card_number, facts, art_mode, art_image_hash, face_image_hash, script, script_problems, updated_at)
         SELECT $1::text, card_number, facts, art_mode, art_image_hash, face_image_hash, script, script_problems,
           $2::bigint
         FROM custom_set_cards WHERE set_id=$3`,
        [setId, now, sourceId],
      );
      await database.query(
        "UPDATE custom_sets SET cover_image_hash=$2, icon_image_hash=$3, showcase_decks=$4, keywords=$5 WHERE id=$1",
        [
          setId,
          source.cover_image_hash,
          source.icon_image_hash,
          JSON.stringify(source.showcase_decks.map((deck) => ({ ...deck, deckId: randomUUID() }))),
          JSON.stringify(source.keywords),
        ],
      );
      await database.query(
        `INSERT INTO custom_image_uploads (account_id, hash, created_at)
         SELECT $1::uuid, hash, $2::bigint FROM custom_images
         WHERE hash IN (SELECT art_image_hash FROM custom_set_cards WHERE set_id=$3)
           OR hash IN (SELECT face_image_hash FROM custom_set_cards WHERE set_id=$3)
           OR hash IN (SELECT cover_image_hash FROM custom_sets WHERE id=$3)
           OR hash IN (SELECT icon_image_hash FROM custom_sets WHERE id=$3)
         ON CONFLICT (account_id, hash) DO NOTHING`,
        [accountId, now, setId],
      );
      await requireCustomImageQuota({ database, accountId });
      return readOwnCustomSet({ database, accountId, setId });
    },
  });
}

async function lockSource({ database, setId }: SourceParams): Promise<SourceSet> {
  const { rows } = await database.query<SourceSet>(
    `SELECT s.set_code, s.name, s.description, s.cover_image_hash, s.icon_image_hash, s.showcase_decks,
       s.keywords,
       s.allows_copies, s.published_build, s.updated_at
     FROM custom_sets s WHERE s.id=$3 AND ${customSetSharedCondition.sql} FOR UPDATE`,
    [...customSetSharedCondition.values, setId],
  );
  const source = rows[0];
  if (source === undefined) {
    throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
  }
  const { rows: builds } = await database.query<{ created_at: string }>(
    "SELECT created_at FROM custom_set_builds WHERE set_id=$1 AND build=$2",
    [setId, source.published_build],
  );
  const publishedAt = Number(builds[0]?.created_at ?? 0);
  if (!isCustomSetCopyable({ allowsCopies: source.allows_copies, updatedAt: Number(source.updated_at), publishedAt })) {
    throw new CustomCardsFailure(CustomCardsError.COPY_NOT_ALLOWED.value);
  }
  return source;
}
