import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomCardFaceCommand, FaceBox, FaceFill } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { getCardColorBand } from "@/customCards/face/getCardColorBand";

type Params = FaceBox & { first: FaceFill; second?: FaceFill; third?: FaceFill };

export function buildSplitFill({ x, y, width, height, first, second, third }: Params): CustomCardFaceCommand[] {
  const base: CustomCardFaceCommand = {
    kind: CustomCardFaceCommandKind.RECT.value,
    x,
    y,
    width,
    height,
    fill: first,
  };
  const right = x + width;
  const laterFills = [second, third].filter((fill) => fill !== undefined);
  const later = laterFills.map((fill, index): CustomCardFaceCommand => {
    const band = getCardColorBand({
      x,
      width,
      faceWidth: customCardLimits.faceWidth,
      index: index + 1,
      count: laterFills.length + 1,
    });
    return {
      kind: CustomCardFaceCommandKind.RECT.value,
      x: band.x,
      width: right - band.x,
      y,
      height,
      fill,
    };
  });
  return [base, ...later];
}
