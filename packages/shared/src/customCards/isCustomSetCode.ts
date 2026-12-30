import { allCards } from "#shared/cards/registry";
import { customCardLimits } from "#shared/customCards/customCardLimits";

const setCodePattern = new RegExp(`^[A-Z]{${customCardLimits.setCodeMinLength},${customCardLimits.setCodeMaxLength}}$`);

export function isCustomSetCode(value: unknown): value is string {
  return (
    typeof value === "string" &&
    setCodePattern.test(value) &&
    !allCards().some((card) => card.set.replace(/\d+$/, "") === value)
  );
}
