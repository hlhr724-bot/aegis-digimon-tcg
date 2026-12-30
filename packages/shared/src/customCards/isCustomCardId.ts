import { parseCustomCardId } from "#shared/customCards/parseCustomCardId";

export function isCustomCardId(value: unknown): value is string {
  return parseCustomCardId(value) !== undefined;
}
