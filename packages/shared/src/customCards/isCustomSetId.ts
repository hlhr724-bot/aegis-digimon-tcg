import { customSetIdAlphabet } from "#shared/customCards/customSetIdAlphabet";

const setIdPattern = new RegExp(`^[${customSetIdAlphabet}]{8}$`);

export function isCustomSetId(value: unknown): value is string {
  return typeof value === "string" && setIdPattern.test(value);
}
