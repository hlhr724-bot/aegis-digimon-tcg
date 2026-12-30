import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardFieldsByKind } from "@aegis/shared/customCards/customCardFieldsByKind";
import type { GameColor } from "@/design/theme";
import { balanceTextLines } from "@/customCards/face/balanceTextLines";
import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildSplitFill } from "@/customCards/face/buildSplitFill";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFaceColors } from "@/customCards/face/CustomCardFaceColors";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { fitShortText } from "@/customCards/face/fitShortText";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getDisplayFont } from "@/customCards/face/getDisplayFont";
import { mixHexColors } from "@/customCards/face/mixHexColors";

type Params = {
  facts: CustomCardFacts;
  palette: CustomCardFaceColors;
  measure: FaceTextMeasurer;
  top: number;
};
type Result = { commands: CustomCardFaceCommand[]; isCut: boolean };
type FillParams = { color: GameColor; top: number };
type LevelParams = { level: number | undefined; top: number };

const LEVEL_PLATE = { width: 112, chamfer: 22, fontSize: 64 };
const NAME_PADDING = 20;
const NAME_LINE_HEIGHT_SHARE = 1.12;

function buildBandFill({ color, top }: FillParams) {
  return {
    line: [0, top, 0, top + customCardFaceMetrics.nameBandHeight] as const,
    stops: [
      [0, mixHexColors({ from: color.base, to: "#ffffff", share: 0.12 })],
      [1, color.edge],
    ] as const,
  };
}

function buildLevelPlate({ level, top }: LevelParams): CustomCardFaceCommand[] {
  const { frame, nameBandHeight } = customCardFaceMetrics;
  const { width, chamfer, fontSize } = LEVEL_PLATE;
  const y = getCenteredBaseline({ centerY: top + nameBandHeight / 2, size: fontSize });
  return [
    buildFacePath({
      path: buildChamferedPath({ x: frame, y: top, width, height: nameBandHeight, topRight: chamfer }),
      fill: customCardFacePalette.ink,
    }),
    buildFaceText({
      text: "Lv.",
      x: frame + 12,
      y,
      font: getDisplayFont({ size: 27, weight: 700 }),
      align: "left",
      fill: customCardFacePalette.onInkMuted,
    }),
    buildFaceText({
      text: String(level ?? "-"),
      x: frame + width - 14,
      y,
      font: getDisplayFont({ size: fontSize, weight: 900 }),
      align: "right",
    }),
  ];
}

export function buildNameBand({ facts, palette, measure, top }: Params): Result {
  const { first, second, third } = palette;
  const { frame, innerWidth, innerRight, nameBandHeight } = customCardFaceMetrics;
  const hasLevelPlate = customCardFieldsByKind[facts.kind].includes("level");
  const left = frame + (hasLevelPlate ? LEVEL_PLATE.width : 0);
  const width = innerRight - left - 2 * NAME_PADDING;
  const runs = [{ text: facts.name, tone: CustomCardTextTone.PLAIN.value }];
  const fit = fitShortText({
    runs,
    width,
    font: { family: customCardFaceFonts.display, weight: 800 },
    sizes: { max: 58, twoLineMax: 36, min: 24 },
    measure,
  });
  const { font, isCut } = fit;
  const lines = isCut ? fit.lines : balanceTextLines({ runs, lines: fit.lines, font, measure });
  const names = lines.map((line, index) => {
    const lineOffset = (index - (lines.length - 1) / 2) * font.size * NAME_LINE_HEIGHT_SHARE;
    return buildFaceText({
      text: line.runs.map((run) => run.text).join(""),
      x: left + NAME_PADDING + width / 2,
      y: getCenteredBaseline({ centerY: top + nameBandHeight / 2 + lineOffset, size: font.size }),
      font,
      stroke: customCardFacePalette.ink,
      strokeWidth: Math.max(5, font.size * 0.16),
    });
  });
  return {
    commands: [
      ...buildSplitFill({
        x: frame,
        y: top,
        width: innerWidth,
        height: nameBandHeight,
        first: buildBandFill({ color: first, top }),
        second: second && buildBandFill({ color: second, top }),
        third: third && buildBandFill({ color: third, top }),
      }),
      ...(hasLevelPlate ? buildLevelPlate({ level: facts.level, top }) : []),
      ...names,
    ],
    isCut,
  };
}
