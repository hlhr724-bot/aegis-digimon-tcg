import { customKeywordNamePattern } from "#shared/customCards/customKeywordNamePattern";
import { getScriptTextMaxLength } from "#shared/customCards/script/getScriptTextMaxLength";
import type { ScriptTextKind } from "#shared/customCards/script/ScriptGrammar";

const UNSAFE_CHARACTERS = /[\p{Cc}\p{Cs}\p{Bidi_Control}]/u;
const REFERENCE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 _/-]*$/;
const CARD_ID_PATTERN = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+$/;

type Params = { value: string; kind: ScriptTextKind };

function hasAllowedCharacters({ value, kind }: Params): boolean {
  if (kind === "prose") {
    return !UNSAFE_CHARACTERS.test(value.replaceAll("\n", ""));
  }
  if (kind === "name" || kind === "customToken") {
    return !UNSAFE_CHARACTERS.test(value);
  }
  if (kind === "customKeyword") {
    return customKeywordNamePattern.test(value);
  }
  return kind === "cardId" ? CARD_ID_PATTERN.test(value) : REFERENCE_PATTERN.test(value);
}

type Result = { isValid: boolean; maxLength: number };

export function checkScriptText({ value, kind }: Params): Result {
  const maxLength = getScriptTextMaxLength(kind);
  const isValid = value.trim().length > 0 && value.length <= maxLength && hasAllowedCharacters({ value, kind });
  return { isValid, maxLength };
}
