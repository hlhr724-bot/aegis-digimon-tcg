import { buildLineFrame } from "@/customCards/face/buildLineFrame";
import { buildTextLineCommands, type CustomCardTextTheme } from "@/customCards/face/buildTextLineCommands";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import { customCardFramedLineMetrics } from "@/customCards/face/customCardFramedLineMetrics";
import type { FittedParagraphLine, FittedSection, FittedSections } from "@/customCards/face/fitCustomCardSections";
import { getFramedLineTextTheme } from "@/customCards/face/getFramedLineTextTheme";

type Params = {
  section: FittedSection;
  fit: FittedSections;
  top: number;
  theme: CustomCardTextTheme;
  x?: number;
};

const DEFAULT_X = customCardFaceMetrics.frame + customCardFaceMetrics.panelPaddingX;

const HALF_CAP_HEIGHT_SHARE = 0.36;

function getParagraphLines(lines: readonly FittedParagraphLine[], start: number): readonly FittedParagraphLine[] {
  const nextStart = lines.findIndex((line, index) => index > start && line.isParagraphStart);
  return lines.slice(start, nextStart === -1 ? undefined : nextStart);
}

export function buildSectionTextCommands({ section, fit, top, theme, x = DEFAULT_X }: Params): CustomCardFaceCommand[] {
  const { font, lineHeight } = fit;
  let lineTop = top;
  return section.lines.flatMap((line, index) => {
    const { frame, gapBefore, isParagraphStart } = line;
    lineTop += gapBefore + (index > 0 ? lineHeight : 0);
    const lineFont = frame?.font ?? font;
    const baseline = lineTop + lineHeight / 2 + lineFont.size * HALF_CAP_HEIGHT_SHARE;
    if (!frame) {
      return buildTextLineCommands({ line, x, baseline, font, theme });
    }
    const { kind, offsetX } = frame;
    const frameX = x + offsetX;
    const text = buildTextLineCommands({
      line,
      x: frameX + font.size * customCardFramedLineMetrics.textInsetShare,
      baseline,
      font: lineFont,
      theme: getFramedLineTextTheme(kind),
    });
    if (!isParagraphStart) {
      return text;
    }
    const lines = getParagraphLines(section.lines, index);
    return [buildLineFrame({ kind, lines, x: frameX, top: lineTop, lineHeight, fontSize: font.size }), ...text];
  });
}
