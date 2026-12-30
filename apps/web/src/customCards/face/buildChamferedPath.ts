import type { FaceBox } from "@/customCards/face/CustomCardFaceCommand";

type Params = FaceBox & { topLeft?: number; topRight?: number; bottomRight?: number; bottomLeft?: number };

export function buildChamferedPath({
  x,
  y,
  width,
  height,
  topLeft = 0,
  topRight = 0,
  bottomRight = 0,
  bottomLeft = 0,
}: Params): string {
  const right = x + width;
  const bottom = y + height;
  return [
    `M${x + topLeft} ${y}`,
    `L${right - topRight} ${y}`,
    `L${right} ${y + topRight}`,
    `L${right} ${bottom - bottomRight}`,
    `L${right - bottomRight} ${bottom}`,
    `L${x + bottomLeft} ${bottom}`,
    `L${x} ${bottom - bottomLeft}`,
    `L${x} ${y + topLeft}Z`,
  ].join("");
}
