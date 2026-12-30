import type { PrintedMaterial } from "#api/customCards/suggestion/PrintedMaterial";

type Params = { material: PrintedMaterial; facts: readonly (keyof PrintedMaterial)[] };

export function hasOnlyMaterialFacts({ material, facts }: Params): boolean {
  return Object.keys(material).every((fact) => facts.some((known) => known === fact));
}
