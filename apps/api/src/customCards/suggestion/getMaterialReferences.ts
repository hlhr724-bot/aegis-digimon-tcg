import type { AssemblyMaterial } from "@aegis/shared/effects/ir/requirements/fusion";
import type { MaterialReference, PrintedMaterial } from "#api/customCards/suggestion/PrintedMaterial";

type NameOrTrait = NonNullable<AssemblyMaterial["nameOrTrait"]>;
type FieldByMatch<Field extends string> = Partial<Record<MaterialReference["match"], Field>>;
type Params<Field extends string> = { material: PrintedMaterial; fields: FieldByMatch<Field> };
type NamedFields<Field extends string> = Partial<Record<Field, string[]>> & { nameOrTrait?: NameOrTrait };

export function getMaterialReferences<Field extends string>({
  material: { references = [] },
  fields,
}: Params<Field>): NamedFields<Field> | undefined {
  const [first] = references;
  const field = references.length === 1 && first ? fields[first.match] : undefined;
  if (first !== undefined && field !== undefined) {
    return { [field]: first.tokens } as NamedFields<Field>;
  }
  const nameOrTrait = references.flatMap(({ match, tokens }): NameOrTrait =>
    match === "keyword" || match === "keywordInText" ? [] : [{ tokens, match }],
  );
  return first !== undefined && nameOrTrait.length === references.length
    ? ({ nameOrTrait } as NamedFields<Field>)
    : undefined;
}
