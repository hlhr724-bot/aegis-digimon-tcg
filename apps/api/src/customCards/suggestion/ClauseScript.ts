import type { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

export interface ClauseScript {
  match: CustomClauseMatch;
  piece: ScriptPiece;
  cardIds: string[];
}
