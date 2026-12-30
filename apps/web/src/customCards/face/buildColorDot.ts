import type { FacePathCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardFrameFills } from "@/customCards/face/customCardFrameFills";

type Params = { color: CustomCardFrameColor; centerX: number; centerY: number; size: number };

const RADIUS_SHARE = 0.38;
const STROKE_SHARE = 0.09;

export function buildColorDot({ color, centerX, centerY, size }: Params): FacePathCommand {
  const radius = size * RADIUS_SHARE;
  return {
    kind: CustomCardFaceCommandKind.PATH.value,
    path: `M${centerX - radius} ${centerY}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0Z`,
    fill: customCardFrameFills[color],
    stroke: "#e9e9ee",
    strokeWidth: size * STROKE_SHARE,
  };
}
