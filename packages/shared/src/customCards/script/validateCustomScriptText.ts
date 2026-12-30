import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import { customScriptLimits } from "#shared/customCards/script/customScriptLimits";
import type { CustomScriptTextValidation } from "#shared/customCards/script/CustomScriptValidation";
import type { CustomScriptRules } from "#shared/customCards/script/CustomScriptRules";
import { formatCustomScript } from "#shared/customCards/script/formatCustomScript";
import { parseJsonWithPositions } from "#shared/customCards/script/parseJsonWithPositions";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";

export function validateCustomScriptText(text: string, rules?: CustomScriptRules): CustomScriptTextValidation {
  if (text.length > customScriptLimits.textMaxLength) {
    return {
      isValid: false,
      problems: [
        {
          code: CustomScriptProblemCode.TOO_LARGE.value,
          path: [],
          expected: { max: customScriptLimits.textMaxLength },
          line: 1,
          column: 1,
        },
      ],
    };
  }
  const parsed = parseJsonWithPositions(text);
  if (!parsed.isParsed) {
    return { isValid: false, problems: [parsed.problem] };
  }
  const validation = validateCustomScript(parsed.value, rules);
  const problems = [
    ...parsed.problems,
    ...(validation.isValid ? [] : validation.problems.map((problem) => ({ ...problem, ...parsed.locate(problem) }))),
  ];
  if (problems.length > 0 || !validation.isValid) {
    return { isValid: false, problems: problems.slice(0, customScriptLimits.reportedProblemsMax) };
  }
  return { ...validation, text: formatCustomScript(validation.script) };
}
