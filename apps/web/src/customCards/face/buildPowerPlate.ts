import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFaceColors } from "@/customCards/face/CustomCardFaceColors";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getDisplayFont } from "@/customCards/face/getDisplayFont";

type Params = { facts: CustomCardFacts; palette: CustomCardFaceColors; measure: FaceTextMeasurer };

const POWER_PLATE = { height: 104, chamfer: 26, edge: 8, padding: 24 };

const KIND_LABELS: Record<CardKind, string> = {
  [CardKind.Digimon]: "DIGIMON",
  [CardKind.DigiEgg]: "DIGI-EGG",
  [CardKind.Tamer]: "TAMER",
  [CardKind.Option]: "OPTION",
};

export function buildPowerPlate({ facts, palette, measure }: Params): CustomCardFaceCommand[] {
  const isDigimon = facts.kind === CardKind.Digimon;
  if (isDigimon && facts.dp === undefined) {
    return [];
  }
  const { height, chamfer, edge, padding } = POWER_PLATE;
  const text = isDigimon ? String(facts.dp) : KIND_LABELS[facts.kind];
  const font = isDigimon ? getDisplayFont({ size: 80, weight: 900 }) : getDisplayFont({ size: 50, weight: 800 });
  const unitFont = getDisplayFont({ size: 28, weight: 700 });
  const unitWidth = isDigimon ? measure({ text: "DP", font: unitFont }) + 8 : 0;
  const width = Math.ceil(measure({ text, font }) + unitWidth + 2 * padding + edge);
  const left = customCardFaceMetrics.width - width;
  const baseline = getCenteredBaseline({ centerY: (height - edge) / 2, size: font.size });
  const textX = left + edge + padding;
  return [
    buildFacePath({
      path: buildChamferedPath({ x: left, y: 0, width, height, bottomLeft: chamfer }),
      fill: (palette.third ?? palette.second ?? palette.first).base,
    }),
    buildFacePath({
      path: buildChamferedPath({
        x: left + edge,
        y: 0,
        width: width - edge,
        height: height - edge,
        bottomLeft: chamfer - edge / 2,
      }),
      fill: customCardFacePalette.ink,
    }),
    buildFaceText({ text, x: textX, y: baseline, font, align: "left" }),
    ...(isDigimon
      ? [
          buildFaceText({
            text: "DP",
            x: customCardFaceMetrics.width - padding,
            y: baseline,
            font: unitFont,
            align: "right",
            fill: customCardFacePalette.onInkMuted,
          }),
        ]
      : []),
  ];
}
