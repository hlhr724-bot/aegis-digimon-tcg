import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import type { EditableScript } from "#shared/customCards/script/editCustomScript";
import { editCustomScriptList } from "#shared/customCards/script/editCustomScriptList";

type Params = { script: EditableScript; index: number };

export function removeCustomScriptEffect({ script, index }: Params): CustomScriptValidation {
  return editCustomScriptList({
    script,
    listPath: ["effects"],
    lastIndex: (length) => length - 1,
    indexes: [index],
    update: (effects) => effects.filter((_, effectIndex) => effectIndex !== index),
  });
}
