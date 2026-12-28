import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { balanceTextLines } from "@/customCards/face/balanceTextLines";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildTemplateColorLayers } from "@/customCards/face/buildTemplateColorLayers";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { fitShortText } from "@/customCards/face/fitShortText";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateInk } from "@/customCards/face/getTemplateInk";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = {
  facts: CustomCardFacts;
  displayId: string;
  shape: CustomCardTemplateShape;
  colors: readonly CustomCardFrameColor[];
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; isCut: boolean };

const NAME = { centerX: 1480, width: 1640, lineHeightShare: 1.06 };
const LEVEL = { labelX: 235, numberX: 560, baseline: 3440, labelSize: 36, numberSize: 58 };
const ID = { right: 2745, size: 24, rarityRight: 2738, raritySize: 17, rarityPadding: 7, rarityHeight: 22 };

export function layoutTemplateNameBand({ facts, displayId, shape, colors, measure }: Params): Result {
  const { bandLeft, bandWidth, shapes } = customCardTemplateMetrics;
  const { bandTop, bandHeight, bandCenterY } = shapes[shape];
  const hasLevelBlock = shape !== CustomCardTemplateShape.TAMER.value && shape !== CustomCardTemplateShape.OPTION.value;
  const ink = getTemplateInk(colors);
  const centerY = getTemplateY(bandCenterY);
  const runs = [{ text: facts.name, tone: CustomCardTextTone.PLAIN.value }];
  const fit = fitShortText({
    runs,
    width: getTemplateX(NAME.width),
    font: { family: customCardFaceFonts.text, weight: 700 },
    sizes: { max: 48, twoLineMax: 25, min: 18 },
    measure,
  });
  const { font, isCut } = fit;
  const lines = isCut ? fit.lines : balanceTextLines({ runs, lines: fit.lines, font, measure });
  const names = lines.map((line, index) =>
    buildFaceText({
      text: line.runs.map((run) => run.text).join(""),
      x: getTemplateX(NAME.centerX),
      y: getCenteredBaseline({
        centerY: centerY + (index - (lines.length - 1) / 2) * font.size * NAME.lineHeightShare,
        size: font.size,
      }),
      font,
      ...ink,
      ...(ink.stroke ? { strokeWidth: font.size * 0.16 } : {}),
    }),
  );
  const levelInk = colors[0] === "black" ? customCardFacePalette.ink : "#ffffff";
  const levelBaseline = getTemplateY(bandCenterY + LEVEL.baseline - shapes.digimon.bandCenterY);
  const level =
    facts.level === undefined || !hasLevelBlock
      ? []
      : [
          buildFaceText({
            text: "Lv.",
            x: getTemplateX(LEVEL.labelX),
            y: levelBaseline,
            font: getTemplateFont({ family: "numbers", size: LEVEL.labelSize }),
            align: "left",
            fill: levelInk,
          }),
          buildFaceText({
            text: String(facts.level),
            x: getTemplateX(LEVEL.numberX),
            y: levelBaseline,
            font: getTemplateFont({ family: "numbers", size: LEVEL.numberSize }),
            align: "right",
            fill: levelInk,
          }),
        ];
  const idColors = colors.slice(-1);
  const idInk = getTemplateInk(idColors);
  const rarityFont = getTemplateFont({ family: "numbers", size: ID.raritySize });
  const { rarity } = facts;
  const rarityWidth = rarity ? measure({ text: rarity, font: rarityFont }) + 2 * ID.rarityPadding : 0;
  const rarityRight = getTemplateX(ID.rarityRight);
  const rarityCenterY = centerY + 14;
  const rarityCommands = rarity
    ? [
        buildFacePath({
          path: buildChamferedPath({
            x: rarityRight - rarityWidth,
            y: rarityCenterY - ID.rarityHeight / 2,
            width: rarityWidth,
            height: ID.rarityHeight,
            topLeft: 4,
            bottomRight: 4,
          }),
          fill: idInk.fill,
        }),
        buildFaceText({
          text: rarity,
          x: rarityRight - rarityWidth / 2,
          y: getCenteredBaseline({ centerY: rarityCenterY, size: ID.raritySize }),
          font: rarityFont,
          fill: idInk.fill === "#ffffff" ? customCardFacePalette.ink : "#ffffff",
        }),
      ]
    : [];
  return {
    commands: [
      ...buildTemplateColorLayers({
        colors,
        getLayer: (color) => `${hasLevelBlock ? "name-level" : "name"}-${color}`,
        box: { x: bandLeft, y: bandTop, width: bandWidth, height: bandHeight },
      }),
      ...level,
      ...names,
      buildFaceText({
        text: displayId,
        x: getTemplateX(ID.right),
        y: getCenteredBaseline({ centerY: rarity ? centerY - 11 : centerY, size: ID.size }),
        font: getTemplateFont({ family: "numbers", size: ID.size }),
        align: "right",
        fill: idInk.fill,
      }),
      ...rarityCommands,
    ],
    isCut,
  };
}
