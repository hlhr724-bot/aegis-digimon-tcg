import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildTextLineCommands, type CustomCardTextTheme } from "@/customCards/face/buildTextLineCommands";
import type { FaceTextMeasurer } from "@/customCards/face/createFaceTextMeasurer";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFaceFonts } from "@/customCards/face/customCardFaceFonts";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { fitShortText } from "@/customCards/face/fitShortText";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import type { CustomCardTextRun } from "@/customCards/face/splitCustomCardText";

type Params = { facts: CustomCardFacts; displayId: string; measure: FaceTextMeasurer };
type Result = { height: number; isCut: boolean; build: (top: number) => CustomCardFaceCommand[] };

const TRAIT_SEPARATOR = "|";

const TRAITS_THEME: CustomCardTextTheme = {
  text: customCardFacePalette.onInk,
  reminder: customCardFacePalette.onInkMuted,
  tags: {},
};

function getTraitRuns({ form, attributes, types }: CustomCardFacts): CustomCardTextRun[] {
  return [form ?? "", attributes.join(" / "), types.join(" / ")]
    .filter((group) => group !== "")
    .flatMap((group, index) => {
      const run = { text: group, tone: CustomCardTextTone.PLAIN.value };
      return index === 0 ? [run] : [{ text: ` ${TRAIT_SEPARATOR} `, tone: CustomCardTextTone.REMINDER.value }, run];
    });
}

export function layoutTraitsRow({ facts, displayId, measure }: Params): Result {
  const idFont = { family: customCardFaceFonts.mono, size: 23, weight: 600 };
  const idText = facts.rarity ? `${displayId} ${facts.rarity}` : displayId;
  const idWidth = measure({ text: idText, font: idFont });
  const { lines, font, isCut } = fitShortText({
    runs: getTraitRuns(facts),
    width: customCardFaceMetrics.innerWidth - 3 * 18 - idWidth,
    font: { family: customCardFaceFonts.body, weight: 600 },
    sizes: { max: 23, twoLineMax: 20, min: 14 },
    measure,
  });
  const lineHeight = font.size * 1.3;
  const height = Math.max(40, lines.length * lineHeight + 12);
  const build = (top: number): CustomCardFaceCommand[] => [
    {
      kind: CustomCardFaceCommandKind.RECT.value,
      x: customCardFaceMetrics.frame,
      y: top,
      width: customCardFaceMetrics.innerWidth,
      height,
      fill: customCardFacePalette.ink,
    },
    ...lines.flatMap((line, index) =>
      buildTextLineCommands({
        line,
        x: customCardFaceMetrics.frame + 18,
        baseline: getCenteredBaseline({
          centerY: top + height / 2 + (index - (lines.length - 1) / 2) * lineHeight,
          size: font.size,
        }),
        font,
        theme: TRAITS_THEME,
      }),
    ),
    buildFaceText({
      text: idText,
      x: customCardFaceMetrics.innerRight - 18,
      y: getCenteredBaseline({ centerY: top + height / 2, size: idFont.size }),
      font: idFont,
      align: "right",
    }),
  ];
  return { build, height, isCut };
}
