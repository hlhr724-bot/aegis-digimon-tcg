import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import { buildTextLineCommands } from "@/customCards/face/buildTextLineCommands";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";
import { fitShortText } from "@/customCards/face/fitShortText";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";
import { getTraitRuns } from "@/customCards/face/getTraitRuns";

type Params = {
  facts: CustomCardFacts;
  shape: CustomCardTemplateShape;
  colors: readonly CustomCardFrameColor[];
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; isCut: boolean };

const BAR = { x: 162, width: 2642, height: 103, visibleHeight: 75 };
const TEXT_LEFT = 640;
const LINE_HEIGHT_SHARE = 0.98;

export function layoutTemplateTraits({ facts, shape, colors, measure }: Params): Result {
  const { textRight, shapes } = customCardTemplateMetrics;
  const { traitsTop } = shapes[shape];
  const runs = getTraitRuns(facts);
  const isDigimon =
    shape === CustomCardTemplateShape.DIGIMON.value || shape === CustomCardTemplateShape.DIGIMON_TALL.value;
  if (runs.length === 0 && !isDigimon) {
    return { commands: [], isCut: false };
  }
  const isWhite = colors[0] === "black";
  const width = getTemplateX(textRight - TEXT_LEFT);
  const { lines, font, isCut } = fitShortText({
    runs,
    width,
    font: { family: customCardFaceFonts.text, weight: 700 },
    sizes: { max: 16, twoLineMax: 10, min: 10 },
    measure,
  });
  const text = isWhite ? customCardFacePalette.ink : "#ffffff";
  const centerY = getTemplateY(traitsTop + BAR.visibleHeight / 2);
  return {
    commands: [
      buildTemplateLayer({
        layer: isWhite ? "traits-white" : "traits-black",
        box: { x: BAR.x, y: traitsTop, width: BAR.width, height: BAR.height },
      }),
      ...lines.flatMap((line, index) =>
        buildTextLineCommands({
          line,
          x: getTemplateX(textRight) - line.width,
          baseline: getCenteredBaseline({
            centerY: centerY + (index - (lines.length - 1) / 2) * font.size * LINE_HEIGHT_SHARE,
            size: font.size,
          }),
          font,
          theme: { text, reminder: text, tags: {} },
        }),
      ),
    ],
    isCut,
  };
}
