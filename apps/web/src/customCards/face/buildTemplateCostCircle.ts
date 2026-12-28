import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = { facts: CustomCardFacts; shape: CustomCardTemplateShape; colors: readonly CustomCardFrameColor[] };

const CIRCLE = { x: 90, y: 72, width: 500, height: 500 };
const NUMBER = { centerX: 372, centerY: 362, size: 72 };

const CIRCLE_LAYERS: Record<CustomCardTemplateShape, string> = {
  digimon: "cost-play",
  "digimon-tall": "cost-play",
  "digimon-link": "cost-play",
  ace: "cost-play",
  dual: "cost-dual",
  egg: "cost-egg",
  tamer: "cost-play",
  option: "cost-use",
  "option-link": "cost-use",
};

export function buildTemplateCostCircle({ facts: { playCost }, shape, colors }: Params): CustomCardFaceCommand[] {
  const isDual = shape === CustomCardTemplateShape.DUAL.value;
  if (playCost === undefined && !isDual && shape !== CustomCardTemplateShape.DIGI_EGG.value) {
    return [];
  }
  return [
    buildTemplateLayer({ layer: CIRCLE_LAYERS[shape], box: CIRCLE }),
    ...colors.map((color) => buildTemplateLayer({ layer: `cost-wedge-${color}`, box: CIRCLE })),
    ...(playCost === undefined || isDual
      ? []
      : [
          buildFaceText({
            text: String(playCost),
            x: getTemplateX(NUMBER.centerX),
            y: getCenteredBaseline({ centerY: getTemplateY(NUMBER.centerY), size: NUMBER.size }),
            font: getTemplateFont({ family: "numbers", size: NUMBER.size }),
            fill: "#ffffff",
          }),
        ]),
  ];
}
