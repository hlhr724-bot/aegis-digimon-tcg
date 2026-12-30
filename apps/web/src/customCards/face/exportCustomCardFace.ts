import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { createCanvasTextMeasure } from "@/customCards/face/createCanvasTextMeasure";
import { createFaceCanvas } from "@/customCards/face/createFaceCanvas";
import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";
import type { CustomCardFaceInput } from "@/customCards/face/CustomCardFaceInput";
import { decodeCustomArt } from "@/customCards/face/decodeCustomArt";
import { defaultCustomCardArtCrop } from "@/customCards/face/defaultCustomCardArtCrop";
import { encodeCustomCardJpeg } from "@/customCards/face/encodeCustomCardJpeg";
import { layoutLoadedCardFace } from "@/customCards/face/layoutLoadedCardFace";
import { loadCustomCardFaceFonts } from "@/customCards/face/loadCustomCardFaceFonts";
import { paintCustomCardFace } from "@/customCards/face/paintCustomCardFace";

type Params = CustomCardFaceInput & { art?: Blob | string | null; artCrop?: CustomCardArtCrop };

export async function exportCustomCardFace({
  art,
  artCrop = defaultCustomCardArtCrop,
  ...input
}: Params): Promise<Blob> {
  const hasArt = Boolean(art) && input.artMode !== CustomCardArtMode.NONE.value;
  const [image] = await Promise.all([art && hasArt ? decodeCustomArt(art) : null, loadCustomCardFaceFonts(input)]);
  try {
    const { canvas, context } = createFaceCanvas({
      width: customCardLimits.faceWidth,
      height: customCardLimits.faceHeight,
    });
    const { commands, frameLayers } = await layoutLoadedCardFace({
      ...input,
      measureText: createCanvasTextMeasure(context),
    });
    paintCustomCardFace({ context, commands, scale: 1, art: image, crop: artCrop, frameLayers });
    return await encodeCustomCardJpeg(canvas);
  } finally {
    image?.close();
  }
}
