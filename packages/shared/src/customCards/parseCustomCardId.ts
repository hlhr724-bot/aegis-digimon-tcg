import type { CustomCardReference } from "#shared/customCards/CustomCardReference";
import { isCustomBuildNumber } from "#shared/customCards/isCustomBuildNumber";
import { isCustomCardNumber } from "#shared/customCards/isCustomCardNumber";
import { isCustomSetId } from "#shared/customCards/isCustomSetId";

export function parseCustomCardId(value: unknown): CustomCardReference | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const match = /^CC(.{8})B([1-9]\d*)-(\d{3})$/.exec(value);
  const setId = match?.[1];
  const build = Number(match?.[2]);
  const cardNumber = Number(match?.[3]);
  return isCustomSetId(setId) && isCustomBuildNumber(build) && isCustomCardNumber(cardNumber)
    ? { setId, build, cardNumber }
    : undefined;
}
