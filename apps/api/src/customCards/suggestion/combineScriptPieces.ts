import type { AuthorScript } from "@aegis/shared/customCards/script/getAuthorScript";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { scriptRequirementKeys } from "#api/customCards/suggestion/ScriptRequirementKey";

const useLimitKeys: ReadonlySet<string> = new Set(["sharedUseKey", "oncePerTurnKey"]);

export function combineScriptPieces(pieces: readonly ScriptPiece[]): AuthorScript {
  const usedKeys = new Set<unknown>();
  const effects = pieces.flatMap((piece, index) => {
    const pieceKeys = listScriptLeaves({ value: piece.effects })
      .filter(({ key }) => useLimitKeys.has(key))
      .map(({ value }) => value);
    const hasUsedKey = pieceKeys.some((key) => usedKeys.has(key));
    const separated = hasUsedKey ? separateUseLimits({ piece, suffix: index + 1 }) : piece.effects;
    pieceKeys.forEach((key) => usedKeys.add(key));
    return separated;
  });
  const requirements = scriptRequirementKeys
    .map((key) => [key, pieces.flatMap((piece): unknown[] => piece[key] ?? [])] as const)
    .filter(([, entries]) => entries.length > 0);
  return { effects, ...Object.fromEntries(requirements) };
}

function separateUseLimits({ piece, suffix }: { piece: ScriptPiece; suffix: number }): ScriptPiece["effects"] {
  return JSON.parse(JSON.stringify(piece.effects), (key: string, value: unknown) =>
    useLimitKeys.has(key) ? `${String(value)}-${suffix}` : value,
  ) as ScriptPiece["effects"];
}
