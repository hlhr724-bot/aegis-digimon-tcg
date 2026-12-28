import type { FaceBox, FaceLayerCommand } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";

type Params = {
  colors: readonly CustomCardFrameColor[];
  getLayer: (color: CustomCardFrameColor) => string;
  box: FaceBox;
  rows?: { top: number; bottom: number };
};

export function buildTemplateColorLayers({
  colors,
  getLayer,
  box,
  rows = { top: 0, bottom: 1 },
}: Params): FaceLayerCommand[] {
  const share = 1 / colors.length;
  return colors.map((color, index) =>
    buildTemplateLayer({
      layer: getLayer(color),
      box: { ...box, x: box.x + index * share * box.width, width: share * box.width },
      source: { x: index * share, y: rows.top, width: share, height: rows.bottom - rows.top },
    }),
  );
}
