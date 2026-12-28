import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = { facts: CustomCardFacts };

const KIND_LABELS: Record<CardKind, string> = {
  [CardKind.Digimon]: "DIGIMON",
  [CardKind.DigiEgg]: "DIGI-EGG",
  [CardKind.Tamer]: "TAMER",
  [CardKind.Option]: "OPTION",
};
const THOUSAND = 1000;
const KIND = { x: 1488, baseline: 148, size: 15 };
const DP = { splitX: 2520, baseline: 382, size: 74, smallSize: 39, labelX: 2650, labelBaseline: 195, labelSize: 25 };

function buildDp(dp: number): CustomCardFaceCommand[] {
  const thousands = Math.floor(dp / THOUSAND);
  const rest = thousands > 0 ? String(dp % THOUSAND).padStart(3, "0") : "";
  const ink = { fill: customCardFacePalette.ink };
  const y = getTemplateY(DP.baseline);
  return [
    buildFaceText({
      text: String(thousands > 0 ? thousands : dp),
      x: getTemplateX(DP.splitX),
      y,
      font: getTemplateFont({ family: "numbers", size: DP.size }),
      align: "right",
      ...ink,
    }),
    buildFaceText({
      text: rest,
      x: getTemplateX(DP.splitX) + 2,
      y,
      font: getTemplateFont({ family: "numbers", size: DP.smallSize }),
      align: "left",
      ...ink,
    }),
    buildFaceText({
      text: "DP",
      x: getTemplateX(DP.labelX),
      y: getTemplateY(DP.labelBaseline),
      font: getTemplateFont({ family: "numbers", size: DP.labelSize }),
      ...ink,
    }),
  ].filter(({ text }) => text !== "");
}

export function buildTemplateHeader({ facts }: Params): CustomCardFaceCommand[] {
  return [
    buildFaceText({
      text: KIND_LABELS[facts.kind],
      x: getTemplateX(KIND.x),
      y: getTemplateY(KIND.baseline),
      font: getTemplateFont({ family: "text", size: KIND.size }),
      fill: facts.kind === CardKind.Option ? "#ffffff" : customCardFacePalette.ink,
    }),
    ...(facts.dp === undefined ? [] : buildDp(facts.dp)),
  ];
}
