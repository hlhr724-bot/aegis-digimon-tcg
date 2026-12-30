import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import { editCustomScript, type EditableScript } from "#shared/customCards/script/editCustomScript";

type Params = { script: EditableScript; path: CustomScriptPath; value: unknown };

export function setCustomScriptValue({ script, path, value }: Params): CustomScriptValidation {
  return editCustomScript({ script, path, update: () => value });
}
