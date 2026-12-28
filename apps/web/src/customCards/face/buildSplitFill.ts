import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomCardFaceCommand, FaceBox, FaceFill } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { getFaceSeamX } from "@/customCards/face/getFaceSeamX";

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
  const bottom = y + height;
  const laterFills = [second, third].filter((fill) => fill !== undefined);
  const stripeWidth = customCardLimits.faceWidth / (laterFills.length + 1);
  const later = laterFills.map((fill, index): CustomCardFaceCommand => {
    const offset = (index + 1) * stripeWidth - customCardLimits.faceWidth / 2;
    return {
      kind: CustomCardFaceCommandKind.PATH.value,
      path: `M${getFaceSeamX(y) + offset} ${y}L${right} ${y}L${right} ${bottom}L${getFaceSeamX(bottom) + offset} ${bottom}Z`,
      fill,
    };
  });
  return [base, ...later];
}
