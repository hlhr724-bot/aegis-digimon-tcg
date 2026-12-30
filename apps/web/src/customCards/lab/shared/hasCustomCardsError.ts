import type { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { AccountApiError } from "@/account/client";

type Params = { error: unknown; code: CustomCardsError };

export function hasCustomCardsError({ error, code }: Params): boolean {
  return error instanceof AccountApiError && error.code === code;
}
