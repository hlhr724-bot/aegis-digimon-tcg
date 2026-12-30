import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";
import type { CustomCardFaceInput } from "@/customCards/face/CustomCardFaceInput";
import { exportCustomCardFace } from "@/customCards/face/exportCustomCardFace";
import { artCropStorage } from "@/customCards/editor/art/artCropStorage";
import { uploadCustomImage } from "@/customCards/editor/art/uploadCustomImage";

type Params = {
  setId: string;
  facts: CustomCardFacts;
  face: Omit<CustomCardFaceInput, "facts">;
  art: { blob: Blob; hash: string } | null;
  artCrop: CustomCardArtCrop;
  script: string | null;
  expectedUpdatedAt: number | null;
  previousCardNumber?: number;
};

export async function saveCard({
  setId,
  facts,
  face,
  art,
  artCrop,
  script,
  expectedUpdatedAt,
  previousCardNumber,
}: Params): Promise<CustomSetCard> {
  const image = await exportCustomCardFace({ ...face, facts, art: art?.blob ?? null, artCrop });
  const faceImageHash = await uploadCustomImage({ setId, image });
  const card = await customCardsApi.putCard({
    setId,
    cardNumber: face.cardNumber,
    request: {
      expectedUpdatedAt,
      expectedSetCode: face.setCode,
      facts,
      artMode: face.artMode,
      artImageHash: art?.hash ?? null,
      faceImageHash,
      script,
      ...(previousCardNumber !== undefined && { previousCardNumber }),
    },
  });
  if (art) {
    artCropStorage.write({ hash: card.faceImageHash ?? art.hash, crop: artCrop });
  }
  return card;
}
