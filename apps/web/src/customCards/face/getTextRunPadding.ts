import { customCardTagMetrics } from "@/customCards/face/customCardTagMetrics";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";

type Params = { tone: CustomCardTextTone; size: number };

export function getTextRunPadding({ tone, size }: Params): number {
  if (tone === CustomCardTextTone.KEYWORD.value) {
    return size * customCardTagMetrics.keywordPaddingShare;
  }
  if (
    tone === CustomCardTextTone.TIMING.value ||
    tone === CustomCardTextTone.FACE_UP_SECURITY.value ||
    tone === CustomCardTextTone.USE_LIMIT.value
  ) {
    return size * customCardTagMetrics.paddingShare;
  }
  return 0;
}
