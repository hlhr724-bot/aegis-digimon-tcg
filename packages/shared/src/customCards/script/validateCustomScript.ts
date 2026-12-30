import { checkScriptGrammar } from "#shared/customCards/script/checkScriptGrammar";
import { copyScriptInput } from "#shared/customCards/script/copyScriptInput";
import { customScriptLimits } from "#shared/customCards/script/customScriptLimits";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import type { CustomScriptRules } from "#shared/customCards/script/CustomScriptRules";
import { findKeywordBodyProblems } from "#shared/customCards/script/findKeywordBodyProblems";
import { findUnavailableShapes } from "#shared/customCards/script/findUnavailableShapes";
import { findUnsupportedCombinations } from "#shared/customCards/script/findUnsupportedCombinations";
import { getAuthorScript, type AuthorScript } from "#shared/customCards/script/getAuthorScript";
import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import type { ScriptValue } from "#shared/customCards/script/ScriptValue";

export function validateCustomScript(
  input: unknown,
  { keywordNames, tokenNames, isKeywordBody = false }: CustomScriptRules = {},
): CustomScriptValidation {
  const copy = copyScriptInput(input);
  if (copy.value === undefined) {
    return { isValid: false, problems: copy.problems };
  }
  const authorScript = isScriptObject(copy.value) ? getAuthorScript(copy.value as unknown as AuthorScript) : copy.value;
  const script = authorScript as unknown as ScriptValue;
  const { problems, nodes } = checkScriptGrammar({
    script,
    keywordNames: isKeywordBody ? [] : keywordNames,
    tokenNames: isKeywordBody ? [] : tokenNames,
  });
  const allProblems = [...copy.problems, ...problems];
  if (allProblems.length === 0 && isScriptObject(script)) {
    allProblems.push(...findUnavailableShapes({ script, nodes }), ...findUnsupportedCombinations(nodes));
    if (isKeywordBody) {
      allProblems.push(...findKeywordBodyProblems(script));
    }
  }
  if (allProblems.length > 0) {
    return { isValid: false, problems: allProblems.slice(0, customScriptLimits.reportedProblemsMax) };
  }
  return {
    isValid: true,
    script: { ...(authorScript as unknown as AuthorScript), coverage: "full", residual: [] },
  };
}
