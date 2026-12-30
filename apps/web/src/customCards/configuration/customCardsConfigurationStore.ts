import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsAudience } from "@aegis/shared/customCards/CustomCardsAudience";
import type { CustomCardsConfiguration } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";

const UNAVAILABLE: CustomCardsConfiguration = {
  audience: CustomCardsAudience.OFF.value,
  canUse: false,
  limits: customCardLimits,
};

const listeners = new Set<() => void>();
let configuration: CustomCardsConfiguration | undefined;
let request: Promise<void> | undefined;

function setConfiguration(next: CustomCardsConfiguration | undefined): void {
  configuration = next;
  for (const listener of listeners) {
    listener();
  }
}

export const customCardsConfigurationStore = {
  get: () => configuration,
  load: (): Promise<void> => {
    request ??= customCardsApi.getConfiguration().then(setConfiguration, () => {
      request = undefined;
      setConfiguration(UNAVAILABLE);
    });
    return request;
  },
  reset: () => {
    request = undefined;
    setConfiguration(undefined);
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
