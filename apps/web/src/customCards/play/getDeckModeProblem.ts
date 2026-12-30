import { getCardDefinition } from "@aegis/shared/cards/registry";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { getCustomDeckStatus } from "@aegis/shared/customCards/getCustomDeckStatus";
import { getPlayBlock } from "@/customCards/deck/getPlayBlock";
import { getDeckPlayModes } from "@/customCards/play/getDeckPlayModes";
import type { Translate } from "@/i18n/translationTypes";

type Params = { deck: ResolvedCustomDeck; payload: CustomBuildPayload; mode: CustomPlayMode; t: Translate };

function getManualCardNames({ mainDeck, eggDeck }: ResolvedCustomDeck): string {
  const names = [...new Set([...mainDeck, ...eggDeck])].flatMap((cardId) => {
    const definition = getCardDefinition(cardId);
    return definition?.custom?.isScripted === false ? [definition.nameEn] : [];
  });
  return names.join(", ");
}

export function getDeckModeProblem({ deck, payload, mode, t }: Params): string | undefined {
  if (getDeckPlayModes({ deck, payload }).includes(mode)) {
    return undefined;
  }
  const status = getCustomDeckStatus({ deck, customBuild: payload });
  if (status.playModes.length === 0) {
    return getPlayBlock({ deck, status, t });
  }
  if (!status.playModes.includes(mode)) {
    return t("customCards.play.manualBlocks", { names: getManualCardNames(deck) });
  }
  return t("customCards.play.previewBlocks");
}
