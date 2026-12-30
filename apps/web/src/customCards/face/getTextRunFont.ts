import type { FaceFont } from "@/customCards/face/CustomCardFaceCommand";
import { customCardTagMetrics } from "@/customCards/face/customCardTagMetrics";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";

type Params = { tone: CustomCardTextTone; font: FaceFont };

const TAG_TONES: ReadonlySet<CustomCardTextTone> = new Set(
  Object.values(CustomCardTextTone)
    .filter((entry) => entry.isTag)
    .map((entry) => entry.value),
);

export function getTextRunFont({ tone, font }: Params): FaceFont {
  if (!TAG_TONES.has(tone)) {
    return font;
  }
  return {
    ...font,
    size: font.size * customCardTagMetrics.fontShare,
    weight: customCardTagMetrics.weight,
    isItalic: false,
  };
}
