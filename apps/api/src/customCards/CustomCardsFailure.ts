import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import type { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomCardsRouteError } from "#api/customCards/CustomCardsRouteError";

export class CustomCardsFailure extends Error {
  constructor(
    readonly code: CustomCardsError | CustomCardsRouteError,
    readonly problems?: CustomCardFactsProblem[],
    readonly freeCardSlots?: number,
  ) {
    super(code);
  }
}
