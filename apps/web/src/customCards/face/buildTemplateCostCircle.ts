import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = { facts: CustomCardFacts; colors: readonly CustomCardFrameColor[] };

const CIRCLE = { x: 90, y: 72, width: 500, height: 500 };
const NUMBER = { centerX: 372, centerY: 362, size: 72 };

function getCircleLayer(kind: CardKind): string {
  if (kind === CardKind.DigiEgg) {
    return "cost-egg";
  }
  return kind === CardKind.Option ? "cost-use" : "cost-play";
}

export function buildTemplateCostCircle({ facts, colors }: Params): CustomCardFaceCommand[] {
  const { kind, playCost } = facts;
  if (playCost === undefined && kind !== CardKind.DigiEgg) {
    return [];
  }
  return [
    buildTemplateLayer({ layer: getCircleLayer(kind), box: CIRCLE }),
    ...colors.map((color) => buildTemplateLayer({ layer: `cost-wedge-${color}`, box: CIRCLE })),
    ...(playCost === undefined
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
