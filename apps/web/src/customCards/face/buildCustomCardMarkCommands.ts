import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { getCardSignature } from "@/customCards/face/getCardSignature";

type Params = { creatorName?: string; measure: FaceTextMeasurer };
type SpineParams = { height: number; outset: number };

const UNIT = customCardLimits.faceWidth / 100;
const TOP = 21 * UNIT;
const WIDTH = 6.8 * UNIT;
const LEFT = customCardLimits.faceWidth - WIDTH;
const RADIUS = 1.6 * UNIT;
const RING = 0.4 * UNIT;
const FONT = { family: customCardFaceFonts.display, size: 3.7 * UNIT, weight: 700 };

function buildSpinePath({ height, outset }: SpineParams): string {
  const left = LEFT - outset;
  const top = TOP - outset;
  const bottom = TOP + height + outset;
  const right = customCardLimits.faceWidth;
  const radius = RADIUS + outset;
  return [
    `M${right} ${top}`,
    `L${left + radius} ${top}`,
    `Q${left} ${top} ${left} ${top + radius}`,
    `L${left} ${bottom - radius}`,
    `Q${left} ${bottom} ${left + radius} ${bottom}`,
    `L${right} ${bottom}Z`,
  ].join("");
}

export function buildCustomCardMarkCommands({ creatorName, measure }: Params): CustomCardFaceCommand[] {
  const signature = getCardSignature(creatorName);
  const height = signature.height * UNIT;
  const { text } = signature;
  const size = FONT.size * Math.min(1, (height - 4 * UNIT) / measure({ text, font: FONT }));
  return [
    {
      kind: CustomCardFaceCommandKind.PATH.value,
      path: buildSpinePath({ height, outset: RING }),
      fill: "rgba(248, 251, 255, 0.45)",
    },
    {
      kind: CustomCardFaceCommandKind.PATH.value,
      path: buildSpinePath({ height, outset: 0 }),
      fill: customCardFacePalette.ink,
    },
    buildFaceText({
      text,
      x: LEFT + WIDTH / 2 - size * 0.33,
      y: TOP + height / 2,
      font: { ...FONT, size },
      isSideways: true,
    }),
  ];
}
