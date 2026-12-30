import type { CustomScriptPath, CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import { customKeywordTriggers } from "#shared/customCards/script/customKeywordTriggers";
import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import type { ScriptObject } from "#shared/customCards/script/ScriptValue";

const CARD_ONLY_KEYS = [
  "effectKey",
  "isBreeding",
  "isFromHand",
  "isFromTrash",
  "isInherited",
  "isLinked",
  "isSecurity",
  "keywordEffect",
  "keywords",
  "customKeywords",
  "timing",
  "timingOverride",
];

function findEffectPaths(effect: ScriptObject): CustomScriptPath[] {
  const keys = CARD_ONLY_KEYS.filter((key) => effect[key] !== undefined && effect[key] !== false);
  const isBattleAreaTrigger = customKeywordTriggers.some((trigger) => trigger === effect.trigger);
  return [...keys, ...(isBattleAreaTrigger ? [] : ["trigger"])].map((key) => [key]);
}

export function findKeywordBodyProblems(script: ScriptObject): CustomScriptProblem[] {
  const { effects, ...cardFields } = script;
  const effectPaths = (Array.isArray(effects) ? effects : []).flatMap((effect, index) =>
    isScriptObject(effect) ? findEffectPaths(effect).map((path) => ["effects", index, ...path]) : [],
  );
  return [...Object.keys(cardFields).map((key) => [key]), ...effectPaths].map((path) => ({
    code: CustomScriptProblemCode.UNSUPPORTED_COMBINATION.value,
    path,
  }));
}
