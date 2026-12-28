import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";

const SEAM_SLOPE = 0.14;

export function getFaceSeamX(y: number): number {
  return customCardLimits.faceWidth / 2 + (customCardLimits.faceHeight / 2 - y) * SEAM_SLOPE;
}
