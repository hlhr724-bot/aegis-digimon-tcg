import { CustomMatchRefusal } from "@/customCards/play/CustomMatchRefusal";
import type { Translate } from "@/i18n/translationTypes";

type Params = { error: string | undefined; isCustomMatch: boolean; t: Translate };

const ILLEGAL_DECK_PREFIX = "illegal deck: ";
const ROOM_NOT_FOUND = "room not found";

export function getCustomMatchRefusal({
  error,
  isCustomMatch,
  t,
}: Params): { title: string; detail: string } | undefined {
  const refusal = Object.values(CustomMatchRefusal).find(({ value }) => value === error);
  if (refusal) {
    return { title: t(refusal.titleKey), detail: t(refusal.messageKey) };
  }
  if (!isCustomMatch) {
    return undefined;
  }
  if (error?.startsWith(ILLEGAL_DECK_PREFIX)) {
    return {
      title: t("customCards.refusal.illegalDeckTitle"),
      detail: t("customCards.refusal.illegalDeck", { reason: error.slice(ILLEGAL_DECK_PREFIX.length) }),
    };
  }
  if (error === ROOM_NOT_FOUND) {
    return { title: t("customCards.join.closedTitle"), detail: t("customCards.join.closedBody") };
  }
  return undefined;
}
