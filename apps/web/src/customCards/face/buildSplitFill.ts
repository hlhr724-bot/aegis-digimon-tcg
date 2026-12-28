import type { CustomCardFaceCommand, FaceBox, FaceFill } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { getFaceSeamX } from "@/customCards/face/getFaceSeamX";

type Params = FaceBox & { first: FaceFill; second?: FaceFill };

export function buildSplitFill({ x, y, width, height, first, second }: Params): CustomCardFaceCommand[] {
  const base: CustomCardFaceCommand = {
    kind: CustomCardFaceCommandKind.RECT.value,
    x,
    y,
    width,
    height,
    fill: first,
  };
  if (!second) {
    return [base];
  }
  const right = x + width;
  const bottom = y + height;
  return [
    base,
    {
      kind: CustomCardFaceCommandKind.PATH.value,
      path: `M${getFaceSeamX(y)} ${y}L${right} ${y}L${right} ${bottom}L${getFaceSeamX(bottom)} ${bottom}Z`,
      fill: second,
    },
  ];
}
