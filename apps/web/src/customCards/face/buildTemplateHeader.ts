import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CardKind } from "@aegis/shared/schema/enums";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { getTemplateInk } from "@/customCards/face/getTemplateInk";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type DpParams = { dp: number; isOutlined: boolean };
type Params = { facts: CustomCardFacts; shape: CustomCardTemplateShape; colors: readonly CustomCardFrameColor[] };

const KIND_LABELS: Record<CardKind, string> = {
  [CardKind.Digimon]: "DIGIMON",
  [CardKind.DigiEgg]: "DIGI-EGG",
  [CardKind.Tamer]: "TAMER",
  [CardKind.Option]: "OPTION",
};
const DUAL_LABEL = "DIGIMON/OPTION";
const DUAL_RULE = { text: "Can't play to the field.", x: 600, baseline: 136, size: 12 };
const THOUSAND = 1000;
const KIND = { x: 1488, baseline: 148, size: 15 };
const DP = {
  splitX: 2520,
  baseline: 382,
  size: 74,
  smallSize: 39,
  labelX: 2650,
  labelBaseline: 195,
  labelSize: 25,
  strokeWidth: 5,
};

function buildDp({ dp, isOutlined }: DpParams): CustomCardFaceCommand[] {
  const thousands = Math.floor(dp / THOUSAND);
  const rest = thousands > 0 ? String(dp % THOUSAND).padStart(3, "0") : "";
  const ink = {
    fill: customCardFacePalette.ink,
    ...(isOutlined && { stroke: "#ffffff", strokeWidth: DP.strokeWidth }),
  };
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

export function buildTemplateHeader({ facts, shape, colors }: Params): CustomCardFaceCommand[] {
  const isDual = shape === CustomCardTemplateShape.DUAL.value;
  return [
    buildFaceText({
      text: isDual ? DUAL_LABEL : KIND_LABELS[facts.kind],
      x: getTemplateX(KIND.x),
      y: getTemplateY(KIND.baseline),
      font: getTemplateFont({ family: "text", size: KIND.size }),
      fill: facts.kind === CardKind.Option ? "#ffffff" : customCardFacePalette.ink,
    }),
    ...(isDual
      ? [
          buildFaceText({
            text: DUAL_RULE.text,
            x: getTemplateX(DUAL_RULE.x),
            y: getTemplateY(DUAL_RULE.baseline),
            font: getTemplateFont({ family: "text", size: DUAL_RULE.size }),
            fill: getTemplateInk(colors.slice(0, 1)).fill,
          }),
        ]
      : []),
    ...(facts.dp === undefined
      ? []
      : buildDp({ dp: facts.dp, isOutlined: shape === CustomCardTemplateShape.ACE.value })),
  ];
}
