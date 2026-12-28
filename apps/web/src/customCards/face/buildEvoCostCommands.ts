import type { EvoCost } from "@aegis/shared/cards/types";
import { COLORS, colorKey } from "@/design/theme";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { groupEvoCosts, type EvoCostGroup } from "@/customCards/face/groupEvoCosts";

type Params = { evoCosts: readonly EvoCost[]; top: number; bottom: number };
type ChipParams = { group: EvoCostGroup; x: number; y: number };

const WIDTH = 100;
const HEIGHT = 102;
const GAP = 8;
const RING = 5;
const CAPTION_HEIGHT = 30;
const CHAMFER = 18;

function buildChip({ group, x, y }: ChipParams): CustomCardFaceCommand[] {
  const inner = {
    x,
    y: y + CAPTION_HEIGHT,
    width: WIDTH - RING,
    height: HEIGHT - CAPTION_HEIGHT - RING,
    bottomRight: CHAMFER - 3,
  };
  const stripeWidth = inner.width / group.colors.length;
  const centerX = x + (WIDTH - RING) / 2;
  const stripes = group.colors.map((color, index) => ({
    kind: CustomCardFaceCommandKind.PATH.value,
    path: buildChamferedPath({
      ...inner,
      width: inner.width - index * stripeWidth,
      x: inner.x + index * stripeWidth,
    }),
    fill: COLORS[colorKey(color)].base,
  }));
  return [
    {
      kind: CustomCardFaceCommandKind.PATH.value,
      path: buildChamferedPath({ x, y, width: WIDTH, height: HEIGHT, topRight: CHAMFER / 2, bottomRight: CHAMFER }),
      fill: customCardFacePalette.ink,
    },
    ...stripes,
    {
      kind: CustomCardFaceCommandKind.TEXT.value,
      text: `Lv.${group.level}`,
      x: centerX,
      y: y + 23,
      font: { family: customCardFaceFonts.display, size: 22, weight: 700 },
      fill: customCardFacePalette.onInk,
      align: "center",
    },
    {
      kind: CustomCardFaceCommandKind.TEXT.value,
      text: String(group.memoryCost),
      x: centerX,
      y: y + CAPTION_HEIGHT + 55,
      font: { family: customCardFaceFonts.display, size: 62, weight: 900 },
      fill: customCardFacePalette.onInk,
      align: "center",
      stroke: customCardFacePalette.ink,
      strokeWidth: 9,
    },
  ];
}

export function buildEvoCostCommands({ evoCosts, top, bottom }: Params): CustomCardFaceCommand[] {
  const rows = Math.max(1, Math.floor((bottom - top) / (HEIGHT + GAP)));
  return groupEvoCosts(evoCosts).flatMap((group, index) =>
    buildChip({
      group,
      x: Math.floor(index / rows) * (WIDTH + GAP),
      y: top + (index % rows) * (HEIGHT + GAP),
    }),
  );
}
