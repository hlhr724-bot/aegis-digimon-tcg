import { balanceTextLines } from "@/customCards/face/balanceTextLines";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { fitShortText } from "@/customCards/face/fitShortText";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getTemplateInk } from "@/customCards/face/getTemplateInk";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = {
  name: string;
  centerX: number;
  centerY: number;
  width: number;
  sizes: { max: number; twoLineMax: number; min: number };
  colors: readonly CustomCardFrameColor[];
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; width: number; isCut: boolean };

const LINE_HEIGHT_SHARE = 1.06;
const STROKE_SHARE = 0.16;

export function layoutTemplateName({ name, centerX, centerY, width, sizes, colors, measure }: Params): Result {
  const ink = getTemplateInk(colors);
  const runs = [{ text: name, tone: CustomCardTextTone.PLAIN.value }];
  const fit = fitShortText({
    runs,
    width: getTemplateX(width),
    font: { family: customCardFaceFonts.text, weight: 700 },
    sizes,
    measure,
  });
  const { font, isCut } = fit;
  const lines = isCut ? fit.lines : balanceTextLines({ runs, lines: fit.lines, font, measure });
  const commands = lines.map((line, index) =>
    buildFaceText({
      text: line.runs.map((run) => run.text).join(""),
      x: getTemplateX(centerX),
      y: getCenteredBaseline({
        centerY: getTemplateY(centerY) + (index - (lines.length - 1) / 2) * font.size * LINE_HEIGHT_SHARE,
        size: font.size,
      }),
      font,
      ...ink,
      ...(ink.stroke ? { strokeWidth: font.size * STROKE_SHARE } : {}),
    }),
  );
  return { commands, width: Math.max(...lines.map((line) => line.width)) / getTemplateX(1), isCut };
}
