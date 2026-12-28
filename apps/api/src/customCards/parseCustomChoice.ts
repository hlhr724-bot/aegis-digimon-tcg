import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

type Params<Choice extends string> = { value: unknown; entries: Record<string, { value: Choice }> };

export function parseCustomChoice<Choice extends string>({ value, entries }: Params<Choice>): Choice {
  const entry = Object.values(entries).find((candidate) => candidate.value === value);
  if (entry === undefined) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return entry.value;
}
