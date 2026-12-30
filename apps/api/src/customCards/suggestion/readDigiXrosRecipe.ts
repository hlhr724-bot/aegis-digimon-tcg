import type { DigiXrosMaterial, DigiXrosRequirement } from "@aegis/shared/effects/ir/requirements/xrosLink";
import { getMaterialLevel } from "#api/customCards/suggestion/getMaterialLevel";
import { getMaterialReferences } from "#api/customCards/suggestion/getMaterialReferences";
import { hasOnlyMaterialFacts } from "#api/customCards/suggestion/hasOnlyMaterialFacts";
import { listPrintedMaterials } from "#api/customCards/suggestion/listPrintedMaterials";
import type { PrintedMaterial } from "#api/customCards/suggestion/PrintedMaterial";

type Params = { materials: string; reduction: number };

const fieldByMatch = {
  nameExact: "names",
  trait: "traits",
  traitContains: "traitContains",
  keywordInText: "texts",
} as const;

export function readDigiXrosRecipe({ materials, reduction }: Params): DigiXrosRequirement | undefined {
  const printed = listPrintedMaterials({ text: materials, separatedBy: "slot" }) ?? [];
  const slots = printed.flatMap((material) => getDigiXrosMaterial(material) ?? []);
  const [only] = printed;
  if (only === undefined || slots.length !== printed.length) {
    return undefined;
  }
  if (printed.length === 1) {
    return only.count === Infinity
      ? { materials: slots, count: "∞", costReduction: reduction }
      : { materials: slots, count: reduction, maxMaterials: only.count ?? 1 };
  }
  return printed.some(({ count, different }) => count === Infinity || different !== undefined)
    ? undefined
    : {
        materials: slots.flatMap((slot, index) => Array.from({ length: printed[index]?.count ?? 1 }, () => slot)),
        count: reduction,
      };
}

function getDigiXrosMaterial(material: PrintedMaterial): DigiXrosMaterial | undefined {
  const { kind, colors, different } = material;
  const references = getMaterialReferences({ material, fields: fieldByMatch });
  const isReadable =
    hasOnlyMaterialFacts({ material, facts: ["count", "kind", "colors", "level", "references", "different"] }) &&
    kind !== "Tamer" &&
    different !== "levels" &&
    different !== "colors";
  if (references === undefined || !isReadable) {
    return undefined;
  }
  return {
    ...(colors && { colors }),
    ...getMaterialLevel(material),
    ...references,
    ...(different === "names" && { differentNames: true }),
    ...(different === "card numbers" && { differentCardNumbers: true }),
  };
}
