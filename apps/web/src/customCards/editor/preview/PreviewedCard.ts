import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";
import type { CustomCardFaceInput } from "@/customCards/face/CustomCardFaceInput";

export type PreviewedCard = CustomCardFaceInput & { art: Blob | null; artCrop: CustomCardArtCrop };
