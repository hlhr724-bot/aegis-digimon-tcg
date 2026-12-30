import { buildChamferedPath } from "@/customCards/face/buildChamferedPath";
import { buildFacePath } from "@/customCards/face/buildFacePath";
import { buildSectionTextCommands } from "@/customCards/face/buildSectionTextCommands";
import type { CustomCardTextTheme } from "@/customCards/face/buildTextLineCommands";
import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { customCardFaceMetrics } from "@/customCards/face/customCardFaceMetrics";
import { customCardFacePalette } from "@/customCards/face/customCardFacePalette";
import { customCardFaceUpSecurityTag } from "@/customCards/face/customCardFaceUpSecurityTag";
import { customCardKeywordTag } from "@/customCards/face/customCardKeywordTag";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import type { FittedSection, FittedSections } from "@/customCards/face/fitCustomCardSections";

type Params = { section: FittedSection; fit: FittedSections; top: number };

const EDGE = 6;

const THEME: CustomCardTextTheme = {
  text: customCardFacePalette.text,
  reminder: customCardFacePalette.textMuted,
  tags: {
    [CustomCardTextTone.TIMING.value]: { fill: "#1c4690", text: "#ffffff" },
    [CustomCardTextTone.FACE_UP_SECURITY.value]: customCardFaceUpSecurityTag,
    [CustomCardTextTone.USE_LIMIT.value]: { fill: "#8f2740", text: "#ffffff" },
    [CustomCardTextTone.KEYWORD.value]: customCardKeywordTag,
  },
};

export function buildEffectPanel({ section, fit, top }: Params): CustomCardFaceCommand[] {
  const { frame, innerWidth, effectPadding, effectChamfer } = customCardFaceMetrics;
  const panel = { x: frame, width: innerWidth, topLeft: effectChamfer, topRight: effectChamfer };
  return [
    buildFacePath({
      path: buildChamferedPath({ ...panel, y: top, height: section.height }),
      fill: customCardFacePalette.ink,
    }),
    buildFacePath({
      path: buildChamferedPath({ ...panel, y: top + EDGE, height: section.height - EDGE }),
      fill: customCardFacePalette.paper,
    }),
    ...buildSectionTextCommands({ section, fit, top: top + effectPadding.top, theme: THEME }),
  ];
}
