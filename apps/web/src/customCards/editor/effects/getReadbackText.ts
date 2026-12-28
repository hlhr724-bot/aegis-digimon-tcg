import type { ReadbackSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";
import { renderReadbackSegments } from "@aegis/shared/customCards/script/renderReadbackSegments";
import { capitalizeFirst } from "@/customCards/editor/effects/capitalizeFirst";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";

type Params = { segments: readonly ReadbackSegment[]; messages: ReadbackMessages };

export function getReadbackText({ segments, messages }: Params): string {
  const text = renderReadbackSegments({ segments, messages })
    .map((piece) => piece.text)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  return capitalizeFirst(text);
}
