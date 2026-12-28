import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import type { LearnedTemplate, LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";

type Params = { template: LearnedTemplate; values: readonly ClauseValue[] };

export function findExactWording({ template, values }: Params): LearnedWording | undefined {
  return template.wordings.find((known) =>
    known.values.every((value, slot) => hasSameClauseValue(value, values[slot])),
  );
}
