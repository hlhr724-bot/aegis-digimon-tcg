import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import { editCustomScript, type EditableScript } from "#shared/customCards/script/editCustomScript";

type Params = { script: EditableScript; path: CustomScriptPath; changes: Readonly<Record<string, unknown>> };

export function changeCustomScriptPart({ script, path, changes }: Params): CustomScriptValidation {
  return editCustomScript({
    script,
    path,
    update: (current) =>
      Object.fromEntries(Object.entries({ ...Object(current), ...changes }).filter(([, value]) => value !== undefined)),
  });
}
