import type { CustomScriptProblem } from "@aegis/shared/customCards/script/CustomScriptProblem";
import type { CustomScriptProblemCode } from "@aegis/shared/customCards/script/CustomScriptProblemCode";
import type { TranslationKey, Translate } from "@/i18n/translationTypes";

type Params = { problem: CustomScriptProblem; t: Translate };

const MESSAGE_KEYS: Record<CustomScriptProblemCode, TranslationKey> = {
  invalid_json: "customCards.editor.script.invalidJson",
  too_large: "customCards.editor.script.tooLarge",
  too_deep: "customCards.editor.script.tooDeep",
  too_many_parts: "customCards.editor.script.tooManyParts",
  forbidden_key: "customCards.editor.script.forbiddenKey",
  duplicate_key: "customCards.editor.script.duplicateKey",
  unknown_key: "customCards.editor.script.unknownKey",
  missing_key: "customCards.editor.script.missingKey",
  unknown_kind: "customCards.editor.script.unknownKind",
  unknown_value: "customCards.editor.script.unknownValue",
  wrong_type: "customCards.editor.script.wrongType",
  not_a_whole_number: "customCards.editor.script.notWhole",
  out_of_range: "customCards.editor.script.outOfRange",
  wrong_length: "customCards.editor.script.wrongLength",
  invalid_text: "customCards.editor.script.invalidText",
  unknown_reference: "customCards.editor.script.unknownReference",
  unsupported_combination: "customCards.editor.script.unsupported",
  not_available_for_custom_cards: "customCards.editor.script.notAvailable",
  path_not_found: "customCards.editor.script.notFound",
};
const LISTED_VALUES_MAX = 6;

export function getScriptProblemMessage({ problem, t }: Params): string {
  const { code, path, expected = {} } = problem;
  const { keys, values, types, min, max } = expected;
  const listed = keys ?? values ?? types ?? [];
  const field = path.filter((part) => typeof part === "string").at(-1) ?? "effects";
  const message = t(MESSAGE_KEYS[code], { field, min: min ?? 0, max: max ?? "" });
  if (listed.length === 0) {
    return message;
  }
  const names = listed.slice(0, LISTED_VALUES_MAX).join(", ");
  return `${message} ${t(
    listed.length > LISTED_VALUES_MAX ? "customCards.editor.script.expectedSome" : "customCards.editor.script.expected",
    { values: names },
  )}`;
}
