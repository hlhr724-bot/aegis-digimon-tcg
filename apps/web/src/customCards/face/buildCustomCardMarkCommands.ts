import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { buildSetGlyphPath } from "@/customCards/face/buildSetGlyphPath";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";

type Params = { setName: string; glyphColors: { top: string; bottom: string }; measure: FaceTextMeasurer };

const UNIT = customCardLimits.faceWidth / 100;
const TOP = 21 * UNIT;
const WIDTH = 6.8 * UNIT;
const HEIGHT = 31 * UNIT;
const LEFT = customCardLimits.faceWidth - WIDTH;
const RADIUS = 1.6 * UNIT;
const RING = 0.4 * UNIT;
const PADDING_TOP = UNIT;
const GLYPH_SHARE = 0.78;
const GLYPH_GAP = 1.2 * UNIT;
const FONT = { family: customCardFaceFonts.display, size: 3.7 * UNIT, weight: 700 };
const LETTER_SPACING = 0.14 * FONT.size;
const CAP_HEIGHT_SHARE = 0.7;
const WORD = "CUSTOM";

function buildSpinePath(outset: number): string {
  const left = LEFT - outset;
  const top = TOP - outset;
  const bottom = TOP + HEIGHT + outset;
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

export function buildCustomCardMarkCommands({ setName, glyphColors, measure }: Params): CustomCardFaceCommand[] {
  const glyphSize = WIDTH * GLYPH_SHARE;
  const glyph = {
    seed: setName,
    x: LEFT + (WIDTH - glyphSize) / 2,
    y: TOP + PADDING_TOP + (WIDTH - glyphSize) / 2,
    size: glyphSize,
  };
  const x = LEFT + (WIDTH - FONT.size * CAP_HEIGHT_SHARE) / 2;
  let y = TOP + PADDING_TOP + WIDTH + GLYPH_GAP;
  const letters = Array.from(WORD, (text): CustomCardFaceCommand => {
    const letter: CustomCardFaceCommand = {
      kind: CustomCardFaceCommandKind.TEXT.value,
      text,
      x,
      y,
      font: FONT,
      fill: customCardFacePalette.onInk,
      align: "left",
      isSideways: true,
    };
    y += measure({ text, font: FONT }) + LETTER_SPACING;
    return letter;
  });
  return [
    { kind: CustomCardFaceCommandKind.PATH.value, path: buildSpinePath(RING), fill: "rgba(248, 251, 255, 0.45)" },
    { kind: CustomCardFaceCommandKind.PATH.value, path: buildSpinePath(0), fill: customCardFacePalette.ink },
    {
      kind: CustomCardFaceCommandKind.PATH.value,
      path: buildSetGlyphPath({ ...glyph, half: "top" }),
      fill: glyphColors.top,
    },
    {
      kind: CustomCardFaceCommandKind.PATH.value,
      path: buildSetGlyphPath({ ...glyph, half: "bottom" }),
      fill: glyphColors.bottom,
    },
    ...letters,
  ];
}
