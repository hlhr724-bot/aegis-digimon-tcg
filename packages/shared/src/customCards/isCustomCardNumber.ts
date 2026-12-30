import { customCardLimits } from "#shared/customCards/customCardLimits";

export function isCustomCardNumber(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= customCardLimits.cardNumberMax;
}
