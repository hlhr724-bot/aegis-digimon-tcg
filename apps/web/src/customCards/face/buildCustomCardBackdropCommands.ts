import type { GameColor } from "@/design/theme";
import type { CustomCardFaceCommand, FaceBox } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { buildSetGlyphPath } from "@/customCards/face/buildSetGlyphPath";
import { buildSplitFill } from "@/customCards/face/buildSplitFill";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { mixHexColors } from "@/customCards/face/mixHexColors";

type Params = FaceBox & {
  setName: string;
  displayId: string;
  glyphColors: { top: string; bottom: string };
  first: GameColor;
  second?: GameColor;
  third?: GameColor;
};

type TilesParams = FaceBox & { seed: string };

const GLYPH_SIZE = 288;
const TILE_SIZE = 54;
const TILE_PITCH = 92;
const TILE_FILL = "rgba(255, 255, 255, 0.085)";
const GLYPH_SHADOW = 12;

function buildTilesPath({ seed, x, y, width, height }: TilesParams): string {
  const columns = Math.floor(width / TILE_PITCH);
  const rows = Math.floor(height / TILE_PITCH);
  const left = x + (width - (columns - 1) * TILE_PITCH - TILE_SIZE) / 2;
  const top = y + (height - (rows - 1) * TILE_PITCH - TILE_SIZE) / 2;
  let path = "";
  for (let index = 0; index < rows * columns; index += 1) {
    const tile = {
      seed,
      x: left + (index % columns) * TILE_PITCH,
      y: top + Math.floor(index / columns) * TILE_PITCH,
      size: TILE_SIZE,
    };
    path += buildSetGlyphPath({ ...tile, half: "top" }) + buildSetGlyphPath({ ...tile, half: "bottom" });
  }
  return path;
}

export function buildCustomCardBackdropCommands({
  x,
  y,
  width,
  height,
  setName,
  displayId,
  glyphColors,
  first,
  second,
  third,
}: Params): CustomCardFaceCommand[] {
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const size = Math.min(GLYPH_SIZE, height * 0.62);
  const glyph = { seed: setName, x: centerX - size / 2, y: centerY - size / 2, size };
  const shadow = { ...glyph, x: glyph.x + GLYPH_SHADOW, y: glyph.y + GLYPH_SHADOW };
  const buildGround = (color: GameColor) => ({
    line: [x, y, x, y + height] as const,
    stops: [
      [0, mixHexColors({ from: color.base, to: customCardFacePalette.ink, share: 0.2 })],
      [1, mixHexColors({ from: color.knock, to: customCardFacePalette.ink, share: 0.55 })],
    ] as const,
  });
  const path = (value: string, fill: string): CustomCardFaceCommand => ({
    kind: CustomCardFaceCommandKind.PATH.value,
    path: value,
    fill,
  });
  const seamless = (box: typeof glyph, half: "top" | "bottom", fill: string): CustomCardFaceCommand => ({
    kind: CustomCardFaceCommandKind.PATH.value,
    path: buildSetGlyphPath({ ...box, half }),
    fill,
    stroke: fill,
    strokeWidth: 2,
  });
  return [
    ...buildSplitFill({
      x,
      y,
      width,
      height,
      first: buildGround(first),
      second: second && buildGround(second),
      third: third && buildGround(third),
    }),
    path(buildTilesPath({ seed: displayId, x, y, width, height }), TILE_FILL),
    {
      kind: CustomCardFaceCommandKind.RECT.value,
      x,
      y,
      width,
      height,
      fill: {
        center: [centerX, centerY],
        radius: size,
        stops: [
          [0, "rgba(255, 255, 255, 0.3)"],
          [1, "rgba(255, 255, 255, 0)"],
        ],
      },
    },
    seamless(shadow, "top", customCardFacePalette.ink),
    seamless(shadow, "bottom", customCardFacePalette.ink),
    seamless(glyph, "top", glyphColors.top),
    seamless(glyph, "bottom", glyphColors.bottom),
  ];
}
