import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import type { EditableScript } from "#shared/customCards/script/editCustomScript";
import { editCustomScriptList } from "#shared/customCards/script/editCustomScriptList";
import type { EffectTrigger } from "#shared/effects/ir/triggers";

type Params = { script: EditableScript; trigger: EffectTrigger };

export function addCustomScriptEffect({ script, trigger }: Params): CustomScriptValidation {
  return editCustomScriptList({
    script,
    listPath: ["effects"],
    lastIndex: (length) => length,
    indexes: [],
    update: (effects) => [...effects, { trigger, actions: [] }],
  });
}
