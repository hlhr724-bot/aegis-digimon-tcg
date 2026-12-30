import type { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardScriptProblem } from "@aegis/shared/customCards/CustomCardScriptProblem";
import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import type { Queryable } from "#api/db/migrator";

type CardRow = {
  card_number: number;
  facts: CustomCardFacts;
  art_mode: CustomCardArtMode;
  art_image_hash: string | null;
  face_image_hash: string | null;
  script: string | null;
  script_problems: string;
  updated_at: string;
};

type Params = { database: Queryable; setId: string };

export async function readCustomSetCards({ database, setId }: Params): Promise<CustomSetCard[]> {
  const { rows } = await database.query<CardRow>(
    `SELECT card_number, facts, art_mode, art_image_hash, face_image_hash, script, script_problems, updated_at
     FROM custom_set_cards WHERE set_id=$1 ORDER BY card_number`,
    [setId],
  );
  return rows.map((row) => ({
    cardNumber: row.card_number,
    facts: row.facts,
    artMode: row.art_mode,
    artImageHash: row.art_image_hash,
    faceImageHash: row.face_image_hash,
    script: row.script,
    scriptProblems: JSON.parse(row.script_problems) as CustomCardScriptProblem[],
    updatedAt: Number(row.updated_at),
  }));
}
