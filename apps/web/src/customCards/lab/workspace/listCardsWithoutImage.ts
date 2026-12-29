import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";

export function listCardsWithoutImage(cards: readonly CustomSetCard[]): CustomSetCard[] {
  return cards.filter(
    ({ faceImageHash, artMode }) => faceImageHash === null && artMode === CustomCardArtMode.NONE.value,
  );
}
