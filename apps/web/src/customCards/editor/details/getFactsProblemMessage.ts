import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import { CustomCardFactsProblemCode } from "@aegis/shared/customCards/CustomCardFactsProblemCode";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { TranslationKey, Translate } from "@/i18n/translationTypes";

type Params = { problem: CustomCardFactsProblem | undefined; t: Translate };

const REQUIRED_KEYS: Record<string, TranslationKey> = {
  name: "customCards.editor.problem.nameRequired",
  colors: "customCards.editor.problem.colorRequired",
  optionColors: "customCards.editor.problem.colorRequired",
};
const MESSAGE_KEYS: Record<CustomCardFactsProblemCode, TranslationKey> = {
  [CustomCardFactsProblemCode.REQUIRED.value]: "customCards.editor.problem.required",
  [CustomCardFactsProblemCode.INVALID_TYPE.value]: "customCards.editor.problem.invalidValue",
  [CustomCardFactsProblemCode.INVALID_VALUE.value]: "customCards.editor.problem.invalidValue",
  [CustomCardFactsProblemCode.INVALID_CHARACTERS.value]: "customCards.editor.problem.invalidCharacters",
  [CustomCardFactsProblemCode.TOO_LONG.value]: "customCards.editor.problem.tooLong",
  [CustomCardFactsProblemCode.TOO_MANY.value]: "customCards.editor.problem.tooMany",
  [CustomCardFactsProblemCode.OUT_OF_RANGE.value]: "customCards.editor.problem.outOfRange",
  [CustomCardFactsProblemCode.DUPLICATE.value]: "customCards.editor.problem.duplicate",
  [CustomCardFactsProblemCode.NOT_APPLICABLE.value]: "customCards.editor.problem.invalidValue",
  [CustomCardFactsProblemCode.UNKNOWN_FIELD.value]: "customCards.editor.problem.invalidValue",
};

function getMaxLength(field: string | number | undefined): number {
  if (field === "creatorName") {
    return customCardLimits.creatorNameMaxLength;
  }
  if (field === "name" || field === "optionName") {
    return customCardLimits.cardNameMaxLength;
  }
  if (field === "linkRequirementText") {
    return customCardLimits.linkRequirementMaxLength;
  }
  return String(field).endsWith("Text") ? customCardLimits.cardTextMaxLength : customCardLimits.traitMaxLength;
}

export function getFactsProblemMessage({ problem, t }: Params): string | undefined {
  if (problem === undefined) {
    return undefined;
  }
  const field = problem.path[0];
  const requiredKey = REQUIRED_KEYS[String(field)];
  if (problem.code === CustomCardFactsProblemCode.REQUIRED.value && requiredKey !== undefined) {
    return t(requiredKey);
  }
  return t(MESSAGE_KEYS[problem.code], { limit: getMaxLength(field) });
}
