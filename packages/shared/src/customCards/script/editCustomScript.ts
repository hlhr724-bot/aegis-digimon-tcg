import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import type { CustomScriptValidation } from "#shared/customCards/script/CustomScriptValidation";
import { getAuthorScript, type AuthorScript } from "#shared/customCards/script/getAuthorScript";
import { updateAtScriptPath } from "#shared/customCards/script/updateAtScriptPath";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";
import type { CompiledCard } from "#shared/effects/ir/card";

export type EditableScript = CompiledCard | AuthorScript;

type Params = { script: EditableScript; path: CustomScriptPath; update: (current: unknown) => unknown };

export function editCustomScript({ script, path, update }: Params): CustomScriptValidation {
  const { isFound, value } = updateAtScriptPath({ value: getAuthorScript(script), path, update });
  return isFound
    ? validateCustomScript(value)
    : { isValid: false, problems: [{ code: CustomScriptProblemCode.PATH_NOT_FOUND.value, path }] };
}
