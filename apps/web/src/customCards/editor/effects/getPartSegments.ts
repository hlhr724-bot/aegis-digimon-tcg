import type { ReadbackSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";

type Params = { key: string; segments: ReadbackSegment[] };

export function getPartSegments({ key, segments }: Params): ReadbackSegment[] {
  return key === "condition" || key === "cost"
    ? [{ type: "text", key: `customCards.readback.part.${key}`, params: { value: segments } }]
    : segments;
}
