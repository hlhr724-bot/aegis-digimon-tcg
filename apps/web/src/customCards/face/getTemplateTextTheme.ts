import type { CustomCardTextTheme } from "@/customCards/face/buildTextLineCommands";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";
import { customCardFaceUpSecurityTag } from "@/customCards/face/customCardFaceUpSecurityTag";
import { customCardKeywordTag } from "@/customCards/face/customCardKeywordTag";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { getTemplateInk } from "@/customCards/face/getTemplateInk";

const DARK_TAGS: CustomCardTextTheme["tags"] = {
  [CustomCardTextTone.TIMING.value]: { fill: "#1c4690", text: "#ffffff" },
  [CustomCardTextTone.FACE_UP_SECURITY.value]: customCardFaceUpSecurityTag,
  [CustomCardTextTone.USE_LIMIT.value]: { fill: "#a3245c", text: "#ffffff" },
  [CustomCardTextTone.KEYWORD.value]: customCardKeywordTag,
};
const LIGHT_TAGS: CustomCardTextTheme["tags"] = {
  [CustomCardTextTone.TIMING.value]: { fill: "#f8fbff", text: "#123266" },
  [CustomCardTextTone.FACE_UP_SECURITY.value]: customCardFaceUpSecurityTag,
  [CustomCardTextTone.USE_LIMIT.value]: { fill: "#ffd5df", text: "#741a31" },
  [CustomCardTextTone.KEYWORD.value]: customCardKeywordTag,
};
const DARK_TEXT: CustomCardTextTheme = { text: "#0b1a33", reminder: "#3b465a", tags: DARK_TAGS };

type Params = { ground: "dark" | "light" | readonly CustomCardFrameColor[] };

export function getTemplateTextTheme({ ground }: Params): CustomCardTextTheme {
  if (ground === "light") {
    return DARK_TEXT;
  }
  if (ground === "dark") {
    return { text: "#ffffff", reminder: "#dbe2ee", tags: DARK_TAGS };
  }
  const { fill, stroke } = getTemplateInk(ground);
  if (fill !== "#ffffff") {
    return DARK_TEXT;
  }
  return { text: fill, reminder: "#eef2f8", tags: LIGHT_TAGS, ...(stroke ? { stroke } : {}) };
}
