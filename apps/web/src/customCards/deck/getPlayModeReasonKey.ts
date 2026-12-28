import type { CustomDeckStatus } from "@aegis/shared/customCards/CustomDeckContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { TranslationKey } from "@/i18n/translationTypes";

type Params = { mode: CustomPlayMode; status: CustomDeckStatus };

const ALLOWED_KEYS: Record<CustomPlayMode, TranslationKey> = {
  [CustomPlayMode.QUEUE.value]: "customDeck.places.queueYes",
  [CustomPlayMode.BOT.value]: "customDeck.places.botYes",
  [CustomPlayMode.PRIVATE_AUTOMATIC.value]: "customDeck.places.automaticYes",
  [CustomPlayMode.PRIVATE_MANUAL.value]: "customDeck.places.manualOptional",
};

const REFUSED_KEYS: Record<CustomPlayMode, TranslationKey> = {
  [CustomPlayMode.QUEUE.value]: "customDeck.places.queueNo",
  [CustomPlayMode.BOT.value]: "customDeck.places.botNo",
  [CustomPlayMode.PRIVATE_AUTOMATIC.value]: "customDeck.places.automaticNo",
  [CustomPlayMode.PRIVATE_MANUAL.value]: "customDeck.places.notReady",
};

export function getPlayModeReasonKey({ mode, status }: Params): TranslationKey {
  if (status.playModes.length === 0) {
    return "customDeck.places.notReady";
  }
  if (!status.playModes.includes(mode)) {
    return REFUSED_KEYS[mode];
  }
  if (mode === CustomPlayMode.PRIVATE_MANUAL.value && status.counts.manual > 0) {
    return "customDeck.places.manualNeeded";
  }
  return ALLOWED_KEYS[mode];
}
