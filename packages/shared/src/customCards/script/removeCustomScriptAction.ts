import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import type { EditableScript } from "#shared/customCards/script/editCustomScript";
import { editCustomScriptList } from "#shared/customCards/script/editCustomScriptList";

type Params = { script: EditableScript; listPath: CustomScriptPath; index: number };

export function removeCustomScriptAction({ script, listPath, index }: Params): CustomScriptValidation {
  return editCustomScriptList({
    script,
    listPath,
    lastIndex: (length) => length - 1,
    indexes: [index],
    update: (items) => items.filter((_, itemIndex) => itemIndex !== index),
  });
}
