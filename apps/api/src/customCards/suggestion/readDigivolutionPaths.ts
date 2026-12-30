import type { DigivolutionRequirement } from "@aegis/shared/effects/ir/requirements/digivolve";
import { getMaterialLevel } from "#api/customCards/suggestion/getMaterialLevel";
import { hasOnlyMaterialFacts } from "#api/customCards/suggestion/hasOnlyMaterialFacts";
import { listPrintedMaterials } from "#api/customCards/suggestion/listPrintedMaterials";
import type { MaterialReference, PrintedMaterial } from "#api/customCards/suggestion/PrintedMaterial";

type Params = { materials: string; cost: number };

const fieldByMatch: Partial<Record<MaterialReference["match"], keyof DigivolutionRequirement>> = {
  nameExact: "namesExact",
  name: "names",
  trait: "traits",
  traitContains: "traitSubstrings",
  text: "texts",
  keywordInText: "texts",
};

export function readDigivolutionPaths({ materials, cost }: Params): DigivolutionRequirement[] | undefined {
  const paths = listPrintedMaterials({ text: materials, separatedBy: "alternative" })?.map((material) =>
    listPaths({ material, cost }),
  );
  return paths?.every((path) => path !== undefined) ? paths.flat() : undefined;
}

function listPaths({
  material,
  cost,
}: {
  material: PrintedMaterial;
  cost: number;
}): DigivolutionRequirement[] | undefined {
  const { kind, colors, level, references, excludedTraits } = material;
  const isReadable =
    hasOnlyMaterialFacts({ material, facts: ["kind", "colors", "level", "references", "excludedTraits"] }) &&
    (kind !== "Digimon" || level !== undefined) &&
    (level !== undefined || references !== undefined) &&
    references?.some(({ match }) => fieldByMatch[match] === undefined) !== true;
  if (!isReadable) {
    return undefined;
  }
  return (references ?? [undefined]).map((reference) => ({
    ...getMaterialLevel(material),
    ...(colors && { colors }),
    ...(reference && { [fieldByMatch[reference.match] ?? ""]: listTokens(reference) }),
    ...(excludedTraits && { excludeTraits: excludedTraits }),
    ...(kind === "Tamer" && { baseIsTamer: true }),
    cost,
    isAlternate: true,
  }));
}

function listTokens({ match, tokens }: MaterialReference): string[] {
  return match === "keywordInText" ? tokens.map((token) => `＜${token}＞`) : tokens;
}
