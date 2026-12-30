import type { ReadbackValueSegment } from "@aegis/shared/customCards/script/CustomScriptReadback";

const TYPED_TEXT_KINDS: ReadonlySet<string | undefined> = new Set(["prose", "name", "cardId"]);

export function isEditableReadbackValue({ allowed }: ReadbackValueSegment): boolean {
  const { number, values = [], booleans = [], text } = allowed;
  return (
    (number !== undefined && number.min < number.max) ||
    values.length > 1 ||
    booleans.length > 1 ||
    TYPED_TEXT_KINDS.has(text?.kind)
  );
}
