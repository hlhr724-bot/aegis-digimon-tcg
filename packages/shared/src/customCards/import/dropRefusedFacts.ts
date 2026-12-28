import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "#shared/customCards/CustomCardFactsProblem";
import { CustomCardFactsProblemCode } from "#shared/customCards/CustomCardFactsProblemCode";
import { parseCustomCardFacts } from "#shared/customCards/parseCustomCardFacts";

type FactField = keyof CustomCardFacts;
type Params = {
  facts: Partial<CustomCardFacts>;
  getSource: (params: { field: FactField; value: unknown }) => string;
};
type Result = { facts: Partial<CustomCardFacts>; refusedTexts: string[] };

const optionFields: readonly FactField[] = ["optionName", "optionEffectText", "optionColors"];
const linkFields: readonly FactField[] = ["linkDp", "linkRequirementText", "linkEffectText"];
const sideFields = [...optionFields, ...linkFields];

export function dropRefusedFacts({ facts, getSource }: Params): Result {
  const accepted = { ...facts };
  const refusedTexts: string[] = [];

  function dropField(field: FactField) {
    const value = accepted[field];
    const items = Array.isArray(value) ? value : [value];
    refusedTexts.push(...items.filter((item) => item !== undefined).map((item) => getSource({ field, value: item })));
    delete accepted[field];
  }

  function dropItem(field: FactField, index: number) {
    const items = accepted[field] as unknown[];
    refusedTexts.push(...items.slice(index, index + 1).map((value) => getSource({ field, value })));
    const rest = items.filter((_, position) => position !== index);
    if (rest.length === 0) {
      delete accepted[field];
    } else {
      Object.assign(accepted, { [field]: rest });
    }
  }

  for (let problem = findRefusal(accepted); problem !== undefined; problem = findRefusal(accepted)) {
    const field = problem.path[0] as FactField;
    const index = problem.path[1];
    if (problem.code === CustomCardFactsProblemCode.REQUIRED.value) {
      (field === "linkDp" ? linkFields : optionFields).forEach(dropField);
    } else if (typeof index === "number") {
      dropItem(field, index);
    } else if (problem.code === CustomCardFactsProblemCode.TOO_MANY.value) {
      dropItem(field, (accepted[field] as unknown[]).length - 1);
    } else {
      dropField(field);
    }
  }
  return { facts: accepted, refusedTexts };
}

function findRefusal(facts: Partial<CustomCardFacts>): CustomCardFactsProblem | undefined {
  const result = parseCustomCardFacts(facts);
  if (result.ok) {
    return undefined;
  }
  const refusals = result.problems.filter(
    ({ path, code }) =>
      code !== CustomCardFactsProblemCode.REQUIRED.value || path[0] === "linkDp" || path[0] === "optionName",
  );
  return refusals.find(({ path }) => sideFields.includes(path[0] as FactField)) ?? refusals[0];
}
