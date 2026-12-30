import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildSectionTextCommands } from "@/customCards/face/buildSectionTextCommands";
import { buildTemplateColorLayers } from "@/customCards/face/buildTemplateColorLayers";
import { getCardFootLayout } from "@/customCards/face/getCardFootLayout";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { customCardTemplateTextType } from "@/customCards/face/customCardTemplateTextType";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { fitCustomCardSections } from "@/customCards/face/fitCustomCardSections";
import { getTemplateTextTheme } from "@/customCards/face/getTemplateTextTheme";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = {
  facts: CustomCardFacts;
  shape: CustomCardTemplateShape;
  colors: readonly CustomCardFrameColor[];
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; cutBlocks: CustomCardTextBlock[] };
type LayerParams = Pick<Params, "shape"> & { block: CustomCardTextBlock; color: CustomCardFrameColor };

const FIRST_LAYER_ROW = 1 / 179;
const TEXT_LEFT = 505;
const TEXT_MARGIN = 65;
const TEXT_TOP = 38;
const VISIBLE_BOTTOM = {
  digimon: { inherited: 4095, security: 4005 },
  "digimon-tall": { inherited: 0, security: 0 },
  "digimon-link": { inherited: 0, security: 0 },
  ace: { inherited: 0, security: 0 },
  dual: { inherited: 0, security: 0 },
  egg: { inherited: 4020, security: 4010 },
  tamer: { inherited: 4095, security: 4010 },
  option: { inherited: 4095, security: 4010 },
  "option-link": { inherited: 0, security: 0 },
} as const satisfies Record<CustomCardTemplateShape, { inherited: number; security: number }>;

function getBoxLayer({ block, shape, color }: LayerParams): string {
  if (block === CustomCardTextBlock.SECURITY_EFFECT.value) {
    return `security-${shape === CustomCardTemplateShape.DIGIMON.value ? "digimon-" : ""}${color}`;
  }
  return `inherited-${shape === CustomCardTemplateShape.DIGI_EGG.value ? "egg-" : ""}${color}`;
}

export function layoutTemplateFoot({ facts, shape, colors, measure }: Params): Result {
  const { section } = getCardFootLayout(facts);
  if (!section) {
    return { commands: [], cutBlocks: [] };
  }
  const block = section.textKey;
  const text = facts[block]?.trim() ?? "";
  const { bandLeft, bandWidth, shapes } = customCardTemplateMetrics;
  const { footTop, footHeight } = shapes[shape];
  const isInherited = block === CustomCardTextBlock.INHERITED_EFFECT.value;
  const layers = buildTemplateColorLayers({
    colors,
    getLayer: (color) => getBoxLayer({ block, shape, color }),
    box: {
      x: bandLeft,
      y: footTop + footHeight * FIRST_LAYER_ROW,
      width: bandWidth,
      height: footHeight * (1 - FIRST_LAYER_ROW),
    },
    rows: { top: FIRST_LAYER_ROW, bottom: 1 },
  });
  const textTop = footTop + TEXT_TOP;
  const textBottom = VISIBLE_BOTTOM[shape][isInherited ? "inherited" : "security"];
  const textHeight = getTemplateY(textBottom - textTop);
  const fit = fitCustomCardSections({
    sections: text === "" ? [] : [{ block, text, fixedHeight: 0 }],
    width: getTemplateX(bandWidth - TEXT_LEFT - TEXT_MARGIN),
    comfortableHeight: textHeight,
    maxHeight: textHeight,
    measure,
    type: customCardTemplateTextType,
  });
  const theme = getTemplateTextTheme({ ground: colors });
  return {
    commands: [
      ...layers,
      ...fit.sections.flatMap((fitted) =>
        buildSectionTextCommands({
          section: fitted,
          fit,
          top: getTemplateY(textTop),
          x: getTemplateX(bandLeft + TEXT_LEFT),
          theme,
        }),
      ),
    ],
    cutBlocks: fit.sections.filter((fitted) => fitted.isCut).map((fitted) => fitted.block),
  };
}
