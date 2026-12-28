import type { CustomScriptPath, CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import { customScriptLimits } from "#shared/customCards/script/customScriptLimits";
import { getUtf8Length } from "#shared/customCards/script/getUtf8Length";
import type { ScriptObject, ScriptValue } from "#shared/customCards/script/ScriptValue";

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

class UnreadableInput extends Error {
  readonly problem: CustomScriptProblem;

  constructor(problem: CustomScriptProblem) {
    super(problem.code);
    this.problem = problem;
  }
}

function isPlainObject(value: object): value is Record<string, unknown> {
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function getTooLargeProblem(): CustomScriptProblem {
  return {
    code: CustomScriptProblemCode.TOO_LARGE.value,
    path: [],
    expected: { max: customScriptLimits.compactJsonMaxBytes },
  };
}

type CopyParams = { value: unknown; path: CustomScriptPath };

function createCopier() {
  const problems: CustomScriptProblem[] = [];
  let parts = 0;
  let characters = 0;

  function countCharacters(text: string): void {
    characters += text.length;
    if (characters > customScriptLimits.compactJsonMaxBytes) {
      throw new UnreadableInput(getTooLargeProblem());
    }
  }

  function reportWrongType(path: CustomScriptPath): undefined {
    problems.push({
      code: CustomScriptProblemCode.WRONG_TYPE.value,
      path,
      expected: { types: ["object", "list", "text", "number", "boolean"] },
    });
    return undefined;
  }

  function copyList({ value, path }: { value: unknown[]; path: CustomScriptPath }): ScriptValue[] {
    const copy: ScriptValue[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const item = copyValue({ value: value[index], path: [...path, index] });
      if (item !== undefined) {
        copy.push(item);
      }
    }
    return copy;
  }

  function copyObject({ value, path }: { value: Record<string, unknown>; path: CustomScriptPath }): ScriptObject {
    const copy: ScriptObject = {};
    for (const key of Object.keys(value)) {
      countCharacters(key);
      if (FORBIDDEN_KEYS.has(key)) {
        problems.push({ code: CustomScriptProblemCode.FORBIDDEN_KEY.value, path: [...path, key] });
        continue;
      }
      const item = copyValue({ value: value[key], path: [...path, key] });
      if (item !== undefined) {
        copy[key] = item;
      }
    }
    return copy;
  }

  function copyValue({ value, path }: CopyParams): ScriptValue | undefined {
    parts += 1;
    if (parts > customScriptLimits.partsMax) {
      throw new UnreadableInput({
        code: CustomScriptProblemCode.TOO_MANY_PARTS.value,
        path,
        expected: { max: customScriptLimits.partsMax },
      });
    }
    if (typeof value === "string") {
      countCharacters(value);
      return value;
    }
    if (value === null || typeof value === "boolean") {
      return value;
    }
    if (typeof value === "number") {
      return Number.isFinite(value) ? value + 0 : reportWrongType(path);
    }
    if (typeof value !== "object") {
      return reportWrongType(path);
    }
    if (path.length >= customScriptLimits.depthMax) {
      throw new UnreadableInput({
        code: CustomScriptProblemCode.TOO_DEEP.value,
        path,
        expected: { max: customScriptLimits.depthMax },
      });
    }
    if (Array.isArray(value)) {
      return copyList({ value, path });
    }
    return isPlainObject(value) ? copyObject({ value, path }) : reportWrongType(path);
  }

  return { copyValue, problems };
}

type Result = { value: ScriptValue | undefined; problems: CustomScriptProblem[] };

export function copyScriptInput(input: unknown): Result {
  const { copyValue, problems } = createCopier();
  try {
    const value = copyValue({ value: input, path: [] });
    if (value !== undefined && getUtf8Length(JSON.stringify(value)) > customScriptLimits.compactJsonMaxBytes) {
      return { value: undefined, problems: [getTooLargeProblem()] };
    }
    return { value, problems };
  } catch (error) {
    if (error instanceof UnreadableInput) {
      return { value: undefined, problems: [error.problem] };
    }
    throw error;
  }
}
