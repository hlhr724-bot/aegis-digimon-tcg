import type { CustomCardsErrorResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { AccountApiError } from "@/account/client";

type Params = { status: number; response: Partial<CustomCardsErrorResponse> };

export class CustomCardsApiError extends AccountApiError {
  readonly problems: NonNullable<CustomCardsErrorResponse["problems"]>;
  readonly freeCardSlots: CustomCardsErrorResponse["freeCardSlots"];

  constructor({ status, response }: Params) {
    super(status, response.error);
    this.problems = response.problems ?? [];
    this.freeCardSlots = response.freeCardSlots;
  }
}
