import type {
  CustomScriptEffectReadback,
  ReadbackSegment,
} from "@aegis/shared/customCards/script/CustomScriptReadback";

const SECTION_FIELDS: ReadonlySet<unknown> = new Set(["isInherited", "isSecurity", "isLinked"]);

function isSectionMark(segments: readonly ReadbackSegment[]): boolean {
  const [segment] = segments;
  return segments.length === 1 && segment?.type === "value" && SECTION_FIELDS.has(segment.path.at(-1));
}

export function getEffectDetails({ details }: CustomScriptEffectReadback): ReadbackSegment[][] {
  return details.filter((segments) => !isSectionMark(segments));
}
