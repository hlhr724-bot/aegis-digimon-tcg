import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { getCustomDeckStatus } from "@aegis/shared/customCards/getCustomDeckStatus";

type Params = { deck: ResolvedCustomDeck; payload: CustomBuildPayload };

export function getDeckPlayModes({ deck, payload }: Params): CustomPlayMode[] {
  const { playModes } = getCustomDeckStatus({ deck, customBuild: payload });
  return payload.kind === CustomBuildKind.PREVIEW.value
    ? playModes.filter((mode) => mode === CustomPlayMode.BOT.value)
    : playModes;
}
