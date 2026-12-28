import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import type { EditableScript } from "#shared/customCards/script/editCustomScript";
import { editCustomScriptList } from "#shared/customCards/script/editCustomScriptList";

type Params = { script: EditableScript; listPath: CustomScriptPath; fromIndex: number; toIndex: number };

export function moveCustomScriptAction({ script, listPath, fromIndex, toIndex }: Params): CustomScriptValidation {
  return editCustomScriptList({
    script,
    listPath,
    lastIndex: (length) => length - 1,
    indexes: [fromIndex, toIndex],
    update: (items) => {
      const remaining = items.filter((_, index) => index !== fromIndex);
      return [...remaining.slice(0, toIndex), items[fromIndex], ...remaining.slice(toIndex)];
    },
  });
}
