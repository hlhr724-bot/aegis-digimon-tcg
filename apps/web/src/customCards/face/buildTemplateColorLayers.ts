import type { FaceBox, FaceLayerCommand } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { getCardColorBand } from "@/customCards/face/getCardColorBand";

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
  return colors.map((color, index) => {
    const band = getCardColorBand({ ...box, faceWidth: customCardTemplateMetrics.width, index, count: colors.length });
    return buildTemplateLayer({
      layer: getLayer(color),
      box: { ...box, ...band },
      source: {
        x: (band.x - box.x) / box.width,
        y: rows.top,
        width: band.width / box.width,
        height: rows.bottom - rows.top,
      },
    });
  });
}
