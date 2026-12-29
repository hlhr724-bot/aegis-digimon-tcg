import type { EvoCost } from "@aegis/shared/cards/types";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildEvoCostStrip } from "@/customCards/face/buildEvoCostStrip";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { groupEvoCosts } from "@/customCards/face/groupEvoCosts";

type Params = { evoCosts: readonly EvoCost[]; top: number; bottom: number };

const WIDTH = 100;
const HEIGHT = 102;
const GAP = 8;
const CAPTION_HEIGHT = 30;

export function buildEvoCostCommands({ evoCosts, top, bottom }: Params): CustomCardFaceCommand[] {
  const rows = Math.max(1, Math.floor((bottom - top) / (HEIGHT + GAP)));
  const offsets = Array<number>(rows).fill(0);
  return groupEvoCosts(evoCosts).flatMap(({ level, costs }, index) => {
    const row = index % rows;
    const x = offsets[row]!;
    const y = top + row * (HEIGHT + GAP);
    const width = WIDTH + (costs.length - 1) * (HEIGHT - CAPTION_HEIGHT);
    offsets[row] = x + width + GAP;
    return [
      buildFacePath({
        path: buildChamferedPath({ x, y, width, height: CAPTION_HEIGHT, topRight: 9 }),
        fill: customCardFacePalette.ink,
      }),
      buildFaceText({
        text: `Lv.${level}`,
        x: x + width / 2,
        y: y + 23,
        font: { family: customCardFaceFonts.display, size: 22, weight: 700 },
      }),
      ...buildEvoCostStrip({
        costs,
        box: { x, y: y + CAPTION_HEIGHT, width, height: HEIGHT - CAPTION_HEIGHT },
      }),
    ];
  });
}
