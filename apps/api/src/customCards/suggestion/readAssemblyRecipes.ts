import type { AssemblyMaterial, AssemblyRequirement } from "@aegis/shared/effects/ir/requirements/fusion";
import type { Keyword } from "@aegis/shared/effects/ir/keywords";
import { getMaterialLevel } from "#api/customCards/suggestion/getMaterialLevel";
import { getMaterialReferences } from "#api/customCards/suggestion/getMaterialReferences";
import { hasOnlyMaterialFacts } from "#api/customCards/suggestion/hasOnlyMaterialFacts";
import { listPrintedMaterials } from "#api/customCards/suggestion/listPrintedMaterials";
import type { PrintedMaterial } from "#api/customCards/suggestion/PrintedMaterial";
import { readPrintedMaterial } from "#api/customCards/suggestion/readPrintedMaterial";

type Params = { materials: string; reduceCost: number };

const fieldByMatch = { nameExact: "namesExact", name: "names", trait: "traits", keyword: "keywords" } as const;
const differenceFields = {
  names: "differentNames",
  levels: "differentLevels",
  colors: "differentColors",
  "card numbers": "differentCardNumbers",
} as const;

export function readAssemblyRecipes({ materials, reduceCost }: Params): AssemblyRequirement[] | undefined {
  const recipes = listRecipes(materials)?.map((slots) => slots.map(getAssemblyMaterial));
  const isReadable = recipes?.flat().every((slot) => slot !== undefined);
  return isReadable
    ? recipes?.map((slots) => ({ reduceCost, materials: slots.filter((slot) => slot !== undefined) }))
    : undefined;
}

function listRecipes(materials: string): PrintedMaterial[][] | undefined {
  const [slotText = "", sharedText, ...rest] = materials.split(/, all /i);
  const slots = listPrintedMaterials({ text: slotText, separatedBy: "slot" });
  if (sharedText === undefined) {
    return slots
      ? [slots]
      : listPrintedMaterials({ text: slotText, separatedBy: "alternative" })?.map((slot) => [slot]);
  }
  const shared = readPrintedMaterial(sharedText);
  const isReadable =
    rest.length === 0 &&
    shared !== undefined &&
    hasOnlyMaterialFacts({ material: shared, facts: ["colors", "references"] }) &&
    slots?.every((slot) => hasOnlyMaterialFacts({ material: slot, facts: ["count", "level"] }));
  return isReadable && slots ? [slots.map((slot) => ({ ...slot, ...shared }))] : undefined;
}

function getAssemblyMaterial(material: PrintedMaterial): AssemblyMaterial | undefined {
  const { count = 1, colors, dpMax, excludedTraits, different } = material;
  const kind = material.kind ?? (dpMax === undefined ? undefined : "Digimon");
  const references = getMaterialReferences({ material, fields: fieldByMatch });
  if (references === undefined || count === Infinity || excludedTraits !== undefined) {
    return undefined;
  }
  const { keywords, ...named } = references;
  return {
    count,
    ...(kind && { kinds: [kind] }),
    ...(colors && { colors }),
    ...getMaterialLevel(material),
    ...(dpMax !== undefined && { dpMax }),
    ...named,
    ...(keywords && { printedKeywords: keywords.map((keyword) => keyword.replace(/[^a-z]/gi, "") as Keyword) }),
    ...(different && { [differenceFields[different]]: true }),
  };
}
