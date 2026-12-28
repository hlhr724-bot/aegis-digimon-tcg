import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";
import { buildTemplateAceFrame } from "@/customCards/face/buildTemplateAceFrame";
import { buildTemplateColorLayers } from "@/customCards/face/buildTemplateColorLayers";
import { buildTemplateDualOutline } from "@/customCards/face/buildTemplateDualOutline";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";

type Params = {
  facts: CustomCardFacts;
  shape: CustomCardTemplateShape;
  colors: readonly CustomCardFrameColor[];
  optionColors: readonly CustomCardFrameColor[];
};
type OutlineParams = Omit<Params, "facts"> & { costSuffix: string };

const OUTLINE = { x: 90, y: 70.5, width: 2717, height: 3950 };
const TALL_SIDES = { top: 0.4, bottom: 0.7727, faceBottom: 3623 };
const LINK_BACKGROUNDS: Partial<Record<CustomCardTemplateShape, CustomCardTemplateShape>> = {
  "digimon-link": CustomCardTemplateShape.DIGIMON.value,
  "option-link": CustomCardTemplateShape.OPTION.value,
};
const BORDER = { x: 166, width: 2632, height: 67, lift: 80 };

function buildOutline({ shape, colors, optionColors, costSuffix }: OutlineParams): CustomCardFaceCommand[] {
  if (shape === CustomCardTemplateShape.DUAL.value) {
    return buildTemplateDualOutline({ colors, optionColors });
  }
  const isTall = shape === CustomCardTemplateShape.DIGIMON_TALL.value;
  const isDigimon =
    isTall || shape === CustomCardTemplateShape.DIGIMON.value || shape === CustomCardTemplateShape.DIGIMON_LINK.value;
  const getLayer = (color: CustomCardFrameColor) => `outline-${isDigimon ? "digimon" : "tamer"}-${color}${costSuffix}`;
  if (!isTall) {
    return buildTemplateColorLayers({ colors, getLayer, box: OUTLINE });
  }
  const tallCutY = OUTLINE.y + OUTLINE.height * TALL_SIDES.top;
  return [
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
  ];
}

export function buildTemplateFrame({ facts, shape, colors, optionColors }: Params): CustomCardFaceCommand[] {
  const { width, height, shapes } = customCardTemplateMetrics;
  const isEgg = shape === CustomCardTemplateShape.DIGI_EGG.value;
  const isDual = shape === CustomCardTemplateShape.DUAL.value;
  if (shape === CustomCardTemplateShape.ACE.value) {
    return buildTemplateAceFrame({ colors });
  }
  const costSuffix = facts.playCost === undefined && !isEgg && !isDual ? "-no-cost" : "";
  const background = buildTemplateLayer({
    layer: `background-${LINK_BACKGROUNDS[shape] ?? shape}${costSuffix}`,
    box: { x: 0, y: 0, width, height },
  });
  if (facts.kind === CardKind.Option) {
    return [background];
  }
  const border =
    facts.kind === CardKind.Digimon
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
  return [background, ...buildOutline({ shape, colors, optionColors, costSuffix }), ...border];
}
