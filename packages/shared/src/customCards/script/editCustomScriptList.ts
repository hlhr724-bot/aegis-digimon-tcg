import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import { editCustomScript, type EditableScript } from "#shared/customCards/script/editCustomScript";

type Params = {
  script: EditableScript;
  listPath: CustomScriptPath;
  lastIndex: (length: number) => number;
  indexes: number[];
  update: (items: unknown[]) => unknown[];
};

export function editCustomScriptList({ script, listPath, lastIndex, indexes, update }: Params): CustomScriptValidation {
  let isInRange = false;
  const result = editCustomScript({
    script,
    path: listPath,
    update: (current) => {
      if (!Array.isArray(current)) {
        return current;
      }
      const highest = lastIndex(current.length);
      isInRange = indexes.every((index) => Number.isInteger(index) && index >= 0 && index <= highest);
      return isInRange ? update(current) : current;
    },
  });
  return isInRange
    ? result
    : { isValid: false, problems: [{ code: CustomScriptProblemCode.PATH_NOT_FOUND.value, path: listPath }] };
}
