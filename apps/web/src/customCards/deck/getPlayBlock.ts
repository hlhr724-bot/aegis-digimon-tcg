import type { CustomDeckStatus, ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { MAIN_DECK_TARGET } from "@aegis/shared/decks/legality";
import type { Translate } from "@/i18n/translationTypes";

type Params = { deck: ResolvedCustomDeck; status: CustomDeckStatus; t: Translate };

export function getPlayBlock({ deck, status, t }: Params): string | undefined {
  if (status.playModes.length > 0) {
    return undefined;
  }
  const count = MAIN_DECK_TARGET - deck.mainDeck.length;
  if (count > 0) {
    return t(count === 1 ? "customDeck.panel.needOne" : "customDeck.panel.needOther", { count });
  }
  return t("customDeck.panel.fixFirst");
}
