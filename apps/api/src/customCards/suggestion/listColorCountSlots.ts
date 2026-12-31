import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

type Params = { piece: ScriptPiece; contexts: readonly (readonly string[])[] };
type ColorCountSlot = { slot: number; key: "colorCount" | "colorCountMin" };

const printedColorCount = /\|#\|(?:(or more colors)|-color\b|colors\b)/;

export function listColorCountSlots({ piece, contexts }: Params): ColorCountSlot[] {
  const keys = new Set(listScriptLeaves({ value: piece }).map(({ key }) => key));
  if (!keys.has("multicolor") || keys.has("colorCount")) {
    return [];
  }
  return contexts.flatMap(([context = ""], slot) => {
    const printed = printedColorCount.exec(context);
    return printed ? [{ slot, key: printed[1] === undefined ? "colorCount" : "colorCountMin" }] : [];
  });
}
