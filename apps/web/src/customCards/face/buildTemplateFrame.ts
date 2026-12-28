import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildTemplateColorLayers } from "@/customCards/face/buildTemplateColorLayers";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";

type Params = { facts: CustomCardFacts; shape: CustomCardTemplateShape; colors: readonly CustomCardFrameColor[] };

const OUTLINE = { x: 90, y: 70.5, width: 2717, height: 3950 };
const TALL_SIDES = { top: 0.4, bottom: 0.7727, faceBottom: 3623 };
const BORDER = { x: 166, width: 2632, height: 67, lift: 80 };

export function buildTemplateFrame({ facts, shape, colors }: Params): CustomCardFaceCommand[] {
  const { width, height, shapes } = customCardTemplateMetrics;
  const isEgg = shape === CustomCardTemplateShape.DIGI_EGG.value;
  const isTall = shape === CustomCardTemplateShape.DIGIMON_TALL.value;
  const isDigimon = isTall || shape === CustomCardTemplateShape.DIGIMON.value;
  const costSuffix = facts.playCost === undefined && !isEgg ? "-no-cost" : "";
  const background = buildTemplateLayer({
    layer: `background-${shape}${costSuffix}`,
    box: { x: 0, y: 0, width, height },
  });
  if (shape === CustomCardTemplateShape.OPTION.value) {
    return [background];
  }
  const getLayer = (color: CustomCardFrameColor) => `outline-${isDigimon ? "digimon" : "tamer"}-${color}${costSuffix}`;
  const tallCutY = OUTLINE.y + OUTLINE.height * TALL_SIDES.top;
  const outline = isTall
    ? [
        ...buildTemplateColorLayers({
          colors,
          getLayer,
          box: { ...OUTLINE, height: OUTLINE.height * TALL_SIDES.top },
          rows: { top: 0, bottom: TALL_SIDES.top },
        }),
        ...buildTemplateColorLayers({
          colors,
          getLayer,
          box: { ...OUTLINE, y: tallCutY, height: TALL_SIDES.faceBottom - tallCutY },
          rows: TALL_SIDES,
        }),
      ]
    : buildTemplateColorLayers({ colors, getLayer, box: OUTLINE });
  const border = isDigimon
    ? buildTemplateColorLayers({
        colors,
        getLayer: (color) => `border-${color}`,
        box: {
          x: BORDER.x,
          y: shapes[shape].effectBottom - BORDER.lift,
          width: BORDER.width,
          height: BORDER.height,
        },
      })
    : [];
  return [background, ...outline, ...border];
}
