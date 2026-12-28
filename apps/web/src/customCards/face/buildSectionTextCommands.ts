import { buildTextLineCommands, type CustomCardTextTheme } from "@/customCards/face/buildTextLineCommands";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import type { FittedSection, FittedSections } from "@/customCards/face/fitCustomCardSections";

type Params = { section: FittedSection; fit: FittedSections; top: number; theme: CustomCardTextTheme };

const HALF_CAP_HEIGHT_SHARE = 0.36;

export function buildSectionTextCommands({ section, fit, top, theme }: Params): CustomCardFaceCommand[] {
  const { font, lineHeight, paragraphGap } = fit;
  let lineTop = top;
  return section.lines.flatMap((line, index) => {
    if (index > 0) {
      lineTop += lineHeight + (line.isParagraphStart ? paragraphGap : 0);
    }
    return buildTextLineCommands({
      line,
      x: customCardFaceMetrics.frame + customCardFaceMetrics.panelPaddingX,
      baseline: lineTop + lineHeight / 2 + font.size * HALF_CAP_HEIGHT_SHARE,
      font,
      theme,
    });
  });
}
