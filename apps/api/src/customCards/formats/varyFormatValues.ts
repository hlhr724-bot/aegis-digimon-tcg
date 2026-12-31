import { variationNames } from "#api/customCards/formats/variationNames";
import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import type { DerivedRules } from "#api/customCards/suggestion/DerivedRules";
import { getDerivedNumber } from "#api/customCards/suggestion/getDerivedNumber";
import { isPrintedLeaf } from "#api/customCards/suggestion/isPrintedLeaf";

type Params = {
  values: readonly ClauseValue[];
  variation: 1 | 2;
  isTogether: boolean;
  isFixed: (value: ClauseValue, slot: number) => boolean;
  derived?: DerivedRules;
};

const dpStep = 1000;

export function varyFormatValues({ values, variation, isTogether, isFixed, derived }: Params): ClauseValue[] {
  const varied = values.map((value, slot) => {
    if (value === 0 || isFixed(value, slot)) {
      return value;
    }
    const sameSlots = values.flatMap((other, position) =>
      isPrintedLeaf({ value: other, printed: value }) ? position : [],
    );
    if (typeof value === "number") {
      const change = variation + (isTogether ? 0 : 2 * sameSlots.indexOf(slot));
      return value + change * (value >= dpStep ? dpStep : 1);
    }
    const names = variationNames[variation];
    return names[(isTogether ? (sameSlots[0] ?? slot) : slot) % names.length] ?? value;
  });
  for (const rule of derived?.rules ?? []) {
    if ("slot" in rule) {
      varied[rule.slot] = getDerivedNumber({ derived: rule, values: varied });
    }
  }
  return varied;
}
