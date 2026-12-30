import type { CustomCardTextTheme } from "@/customCards/face/buildTextLineCommands";
import type { CustomCardFramedLine } from "@/customCards/face/CustomCardFramedLine";
import { customCardKeywordTag } from "@/customCards/face/customCardKeywordTag";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import { getFramedLinePaint } from "@/customCards/face/getFramedLinePaint";

export function getFramedLineTextTheme(kind: CustomCardFramedLine): CustomCardTextTheme {
  const { tagFill, text } = getFramedLinePaint(kind);
  return {
    text,
    reminder: text,
    tags: {
      [CustomCardTextTone.TIMING.value]: { fill: tagFill, text: "#ffffff" },
      [CustomCardTextTone.KEYWORD.value]: customCardKeywordTag,
    },
  };
}
