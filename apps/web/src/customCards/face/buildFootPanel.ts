import { buildFaceText } from "@/customCards/face/buildFaceText";
import { buildSectionTextCommands } from "@/customCards/face/buildSectionTextCommands";
import { buildSplitFill } from "@/customCards/face/buildSplitFill";
import type { CustomCardTextTheme } from "@/customCards/face/buildTextLineCommands";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import type { CustomCardFaceColors } from "@/customCards/face/CustomCardFaceColors";
import { customCardFaceUpSecurityTag } from "@/customCards/face/customCardFaceUpSecurityTag";
import { customCardKeywordTag } from "@/customCards/face/customCardKeywordTag";
import { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import type { FittedSection, FittedSections } from "@/customCards/face/fitCustomCardSections";
import { getCenteredBaseline } from "@/customCards/face/getCenteredBaseline";
import { getDisplayFont } from "@/customCards/face/getDisplayFont";

type Params = {
  sections: readonly FittedSection[];
  fit: FittedSections;
  palette: CustomCardFaceColors;
  top: number;
  height: number;
};

const LABELS: Partial<Record<CustomCardTextBlock, string>> = {
  [CustomCardTextBlock.INHERITED_EFFECT.value]: "INHERITED EFFECT",
  [CustomCardTextBlock.SECURITY_EFFECT.value]: "SECURITY EFFECT",
  [CustomCardTextBlock.OPTION_EFFECT.value]: "OPTION EFFECT",
  [CustomCardTextBlock.LINK_EFFECT.value]: "LINK EFFECT",
};
const LABEL_FONT_SIZE = 20;
const LABEL_RISE = 3;
const DIVIDER_HEIGHT = 3;

const THEME: CustomCardTextTheme = {
  text: "#ffffff",
  reminder: "#dbe2ee",
  tags: {
    [CustomCardTextTone.TIMING.value]: { fill: "#f8fbff", text: "#123266" },
    [CustomCardTextTone.FACE_UP_SECURITY.value]: customCardFaceUpSecurityTag,
    [CustomCardTextTone.USE_LIMIT.value]: { fill: "#ffd5df", text: "#741a31" },
    [CustomCardTextTone.KEYWORD.value]: customCardKeywordTag,
  },
};

export function buildFootPanel({ sections, fit, palette, top, height }: Params): CustomCardFaceCommand[] {
  const { frame, innerWidth, panelPaddingX, footPadding, footLabelHeight } = customCardFaceMetrics;
  const commands = buildSplitFill({
    x: frame,
    y: top,
    width: innerWidth,
    height,
    first: palette.first.knock,
    second: palette.second?.knock,
    third: palette.third?.knock,
  });
  let sectionTop = top;
  for (const section of sections) {
    if (sectionTop > top) {
      commands.push({
        kind: CustomCardFaceCommandKind.RECT.value,
        x: frame,
        y: sectionTop,
        width: innerWidth,
        height: DIVIDER_HEIGHT,
        fill: customCardFacePalette.ink,
      });
    }
    const labelTop = sectionTop + footPadding.top;
    commands.push(
      buildFaceText({
        text: LABELS[section.block] ?? "",
        x: frame + panelPaddingX,
        y: getCenteredBaseline({ centerY: labelTop + footLabelHeight / 2 - LABEL_RISE, size: LABEL_FONT_SIZE }),
        font: getDisplayFont({ size: LABEL_FONT_SIZE, weight: 700 }),
        align: "left",
      }),
      ...buildSectionTextCommands({ section, fit, top: labelTop + footLabelHeight, theme: THEME }),
    );
    sectionTop += section.height;
  }
  return commands;
}
