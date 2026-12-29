import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { Translate } from "@/i18n/translationTypes";

type Params = { cardCount: number; t: Translate };

export function getCardLimitMessage({ cardCount, t }: Params): string {
  if (cardCount >= customCardLimits.cardsPerSet) {
    return t("cardLab.workspace.cardLimit", { count: cardCount });
  }
  return t("cardLab.workspace.noNumbers");
}
