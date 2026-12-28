import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import type { EditableScript } from "#shared/customCards/script/editCustomScript";
import { editCustomScriptList } from "#shared/customCards/script/editCustomScriptList";
import type { Action } from "#shared/effects/ir/actions/action";

type Params = { script: EditableScript; listPath: CustomScriptPath; action: Action; index?: number };

export function addCustomScriptAction({ script, listPath, action, index }: Params): CustomScriptValidation {
  return editCustomScriptList({
    script,
    listPath,
    lastIndex: (length) => length,
    indexes: index === undefined ? [] : [index],
    update: (items) => [...items.slice(0, index), action, ...(index === undefined ? [] : items.slice(index))],
  });
}
