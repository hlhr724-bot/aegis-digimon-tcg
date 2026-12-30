import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";

type Params = { facts: CustomCardFacts; pastedFacts: Partial<CustomCardFacts> };
type Result = { change: Partial<CustomCardFacts>; replacedFields: (keyof CustomCardFacts)[] };

const NO_SPECIAL_SIDE: Partial<CustomCardFacts> = {
  overflowMemory: undefined,
  optionName: undefined,
  optionEffectText: undefined,
  optionColors: undefined,
  linkDp: undefined,
  linkRequirementText: undefined,
  linkEffectText: undefined,
};

function isFilled(value: unknown): boolean {
  return value !== undefined && value !== "" && !(Array.isArray(value) && value.length === 0);
}

export function getPastedFactsChange({ facts, pastedFacts }: Params): Result {
  const change = { ...NO_SPECIAL_SIDE, ...pastedFacts };
  const replacedFields = (Object.keys(change) as (keyof CustomCardFacts)[]).filter(
    (field) => isFilled(facts[field]) && JSON.stringify(facts[field]) !== JSON.stringify(change[field]),
  );
  return { change, replacedFields };
}
