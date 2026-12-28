import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildSectionTextCommands } from "@/customCards/face/buildSectionTextCommands";
import { buildTemplateLayer } from "@/customCards/face/buildTemplateLayer";
import { buildTemplateSetEmblem } from "@/customCards/face/buildTemplateSetEmblem";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import { customCardTemplateTextType } from "@/customCards/face/customCardTemplateTextType";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { fitCustomCardSections } from "@/customCards/face/fitCustomCardSections";
import { getAceOverflowReminder } from "@/customCards/face/getAceOverflowReminder";
import { getTemplateFont } from "@/customCards/face/getTemplateFont";
import { getTemplateTextTheme } from "@/customCards/face/getTemplateTextTheme";
import { getTemplateX } from "@/customCards/face/getTemplateX";
import { getTemplateY } from "@/customCards/face/getTemplateY";

type Params = {
  facts: CustomCardFacts;
  overflowMemory: number;
  colors: readonly CustomCardFrameColor[];
  setName: string;
  glyphColors: { top: string; bottom: string };
  measure: FaceTextMeasurer;
};
type Result = { commands: CustomCardFaceCommand[]; cutBlocks: CustomCardTextBlock[] };

const { width: CARD_WIDTH, height: CARD_HEIGHT, textRight } = customCardTemplateMetrics;
const BAR = { x: 94, y: 3525, width: 2749, height: 326 };
const OVERFLOW = { x: 1170, baseline: 3677, size: 22, strokeWidth: 4 };
const REMINDER = {
  size: 18.5,
  lines: [
    { x: 1320, baseline: 3684 },
    { x: 640, baseline: 3777 },
  ],
} as const;
const EMBLEM = { x: 283, y: 3850, width: 231, height: 226 };
const INHERITED = { left: 590, top: 3842, bottom: 4095 };
const PRINTED_DASH = { x: 600, y: 3900, width: 140, height: 130, cleanX: 760 };

function buildDashCover(color: CustomCardFrameColor): CustomCardFaceCommand {
  const { cleanX, ...box } = PRINTED_DASH;
  return buildTemplateLayer({
    layer: `ace-${color}`,
    box,
    source: {
      x: cleanX / CARD_WIDTH,
      y: box.y / CARD_HEIGHT,
      width: box.width / CARD_WIDTH,
      height: box.height / CARD_HEIGHT,
    },
  });
}

export function layoutTemplateAceFoot({
  facts,
  overflowMemory,
  colors,
  setName,
  glyphColors,
  measure,
}: Params): Result {
  const text = facts.inheritedEffectText?.trim() ?? "";
  const height = getTemplateY(INHERITED.bottom - INHERITED.top);
  const fit = fitCustomCardSections({
    sections: text === "" ? [] : [{ block: CustomCardTextBlock.INHERITED_EFFECT.value, text, fixedHeight: 0 }],
    width: getTemplateX(textRight - INHERITED.left),
    comfortableHeight: height,
    maxHeight: height,
    measure,
    type: customCardTemplateTextType,
  });
  const theme = getTemplateTextTheme({ ground: colors });
  return {
    commands: [
      buildTemplateLayer({ layer: "ace-bar", box: BAR }),
      buildFaceText({
        text: `-${overflowMemory}`,
        x: getTemplateX(OVERFLOW.x),
        y: getTemplateY(OVERFLOW.baseline),
        font: getTemplateFont({ family: "text", size: OVERFLOW.size }),
        fill: customCardFacePalette.ink,
        stroke: "#eeeeee",
        strokeWidth: OVERFLOW.strokeWidth,
      }),
      ...getAceOverflowReminder({ overflowMemory }).map((line, index) =>
        buildFaceText({
          text: line,
          x: getTemplateX(REMINDER.lines[index]?.x ?? 0),
          y: getTemplateY(REMINDER.lines[index]?.baseline ?? 0),
          font: getTemplateFont({ family: "text", size: REMINDER.size }),
          align: "left",
        }),
      ),
      ...buildTemplateSetEmblem({ box: EMBLEM, setName, glyphColors }),
      ...(text === "" ? [] : [buildDashCover(colors[0] ?? "white")]),
      ...fit.sections.flatMap((section) =>
        buildSectionTextCommands({
          section,
          fit,
          top: getTemplateY(INHERITED.top),
          x: getTemplateX(INHERITED.left),
          theme,
        }),
      ),
    ],
    cutBlocks: fit.sections.filter((section) => section.isCut).map((section) => section.block),
  };
}
