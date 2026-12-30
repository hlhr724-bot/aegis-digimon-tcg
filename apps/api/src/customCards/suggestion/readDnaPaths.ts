import type { DnaDigivolveRequirement } from "@aegis/shared/effects/ir/requirements/fusion";
import { hasOnlyMaterialFacts } from "#api/customCards/suggestion/hasOnlyMaterialFacts";
import { listPrintedMaterials } from "#api/customCards/suggestion/listPrintedMaterials";
import type { MaterialReference, PrintedMaterial } from "#api/customCards/suggestion/PrintedMaterial";

type Params = { materials: string; cost: number };
type DnaMaterial = DnaDigivolveRequirement["materials"][number];

const fieldByMatch: Partial<Record<MaterialReference["match"], keyof DnaMaterial>> = {
  nameExact: "namesExact",
  name: "names",
  text: "namesInText",
};

export function readDnaPaths({ materials, cost }: Params): DnaDigivolveRequirement[] | undefined {
  const printed = listPrintedMaterials({ text: materials, separatedBy: "slot" });
  const [firstOptions, secondOptions] = printed?.map(listDnaMaterials) ?? [];
  if (printed?.length !== 2 || firstOptions === undefined || secondOptions === undefined) {
    return undefined;
  }
  return firstOptions.flatMap((first) => secondOptions.map((second) => ({ cost, materials: [first, second] })));
}

function listDnaMaterials(material: PrintedMaterial): DnaMaterial[] | undefined {
  const { colors, level, references } = material;
  const isReadable =
    hasOnlyMaterialFacts({ material, facts: ["colors", "level", "references"] }) &&
    (level !== undefined || references !== undefined) &&
    (level === undefined || level.op === "eq") &&
    references?.some(({ match }) => fieldByMatch[match] === undefined) !== true;
  if (!isReadable) {
    return undefined;
  }
  return (colors ?? [undefined]).flatMap((color) =>
    (references ?? [undefined]).map((reference) => ({
      ...(color && { color }),
      ...(level && { level: level.value }),
      ...(reference && { [fieldByMatch[reference.match] ?? ""]: reference.tokens }),
    })),
  );
}
