import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import type { DerivedNumber } from "#api/customCards/suggestion/DerivedRules";

type Params = { derived: DerivedNumber; values: readonly ClauseValue[] };

export function getDerivedNumber({ derived, values }: Params): number {
  const { plus, minus = [], offset = 0 } = derived;
  const addValues = (slots: readonly number[]) => slots.reduce((total, slot) => total + Number(values[slot]), 0);
  return addValues(plus) - addValues(minus) + offset;
}
