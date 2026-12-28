import { clampAvatarCrop } from "@/account/normalizeAvatarImage";
import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";
import type { FaceBox } from "@/customCards/face/CustomCardFaceCommand";

type Size = Pick<FaceBox, "width" | "height">;
type Params = { image: Size; slot: Size; crop: CustomCardArtCrop };

export function getArtSourceBox({ image, slot, crop }: Params): FaceBox {
  const { zoom, offsetX, offsetY } = clampAvatarCrop(crop);
  const scale = Math.max(slot.width / image.width, slot.height / image.height) * zoom;
  const width = slot.width / scale;
  const height = slot.height / scale;
  return {
    x: ((image.width - width) / 2) * (1 + offsetX),
    y: ((image.height - height) / 2) * (1 + offsetY),
    width,
    height,
  };
}
