import type { PrintedMaterial } from "#api/customCards/suggestion/PrintedMaterial";
import { readPrintedMaterial } from "#api/customCards/suggestion/readPrintedMaterial";

type Params = { text: string; separatedBy: "slot" | "alternative" };

const separators = {
  slot: /\s*(?:\+| x | × |×|(?<=\]) ?xD7 ?)\s*(?![^[]*\])/,
  alternative: /(?<=\]|trait|traits|name|text)(?:\/| or )(?=(?:[a-z/]+ )?lv\.|(?:digimon|tamer)\b)/i,
} as const satisfies Record<Params["separatedBy"], RegExp>;

export function listPrintedMaterials({ text, separatedBy }: Params): PrintedMaterial[] | undefined {
  const materials = text.split(separators[separatedBy]).map(readPrintedMaterial);
  return materials.every((material) => material !== undefined) ? materials : undefined;
}
