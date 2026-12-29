import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import { getDraftCropKey } from "@/customCards/editor/art/getDraftCropKey";
import { artCropStorage } from "@/customCards/editor/art/artCropStorage";
import { defaultCustomCardArtCrop } from "@/customCards/face/defaultCustomCardArtCrop";
import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";

type Params = { setId: string; cards: readonly CustomSetCard[] };
type MissingImage = CustomSetCard & { artCrop: CustomCardArtCrop };

export function listCardsWithoutImage({ setId, cards }: Params): MissingImage[] {
  const missing: MissingImage[] = [];
  for (const card of cards) {
    const { faceImageHash, cardNumber, artImageHash, artMode } = card;
    if (faceImageHash !== null) {
      continue;
    }
    const artCrop =
      artMode === CustomCardArtMode.NONE.value
        ? defaultCustomCardArtCrop
        : artImageHash &&
          artCropStorage.read(getDraftCropKey({ setId, cardNumber, artImageHash, updatedAt: card.updatedAt }));
    if (artCrop) {
      missing.push({ ...card, artCrop });
    }
  }
  return missing;
}
