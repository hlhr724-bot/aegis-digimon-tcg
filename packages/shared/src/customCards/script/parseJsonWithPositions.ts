import type { CustomScriptPath, CustomScriptProblem } from "#shared/customCards/script/CustomScriptProblem";
import { CustomScriptProblemCode } from "#shared/customCards/script/CustomScriptProblemCode";
import { customScriptLimits } from "#shared/customCards/script/customScriptLimits";
import type { ScriptObject, ScriptValue } from "#shared/customCards/script/ScriptValue";

const NUMBER_PATTERN = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const LITERALS: ReadonlyMap<string, boolean | null> = new Map([
  ["true", true],
  ["false", false],
  ["null", null],
]);

class JsonFailure extends Error {
  readonly problem: CustomScriptProblem;

  constructor(problem: CustomScriptProblem) {
    super(problem.code);
    this.problem = problem;
  }
}

function getPosition({ text, offset }: { text: string; offset: number }): { line: number; column: number } {
  const lines = text.slice(0, offset).split("\n");
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
}

function createParser(text: string) {
  const valueOffsets = new Map<string, number>();
  const keyOffsets = new Map<string, number>();
  const problems: CustomScriptProblem[] = [];
  let offset = 0;

  function fail({ path, expected }: { path: CustomScriptPath; expected: string[] }): never {
    throw new JsonFailure({
      code: CustomScriptProblemCode.INVALID_JSON.value,
      path,
      expected: { values: expected },
      ...getPosition({ text, offset }),
    });
  }

  function skipWhitespace(): void {
    while (offset < text.length && " \t\r\n".includes(text.charAt(offset))) {
      offset += 1;
    }
  }

  function takeCharacter(character: string): boolean {
    skipWhitespace();
    if (text.charAt(offset) !== character) {
      return false;
    }
    offset += 1;
    return true;
  }

  function parseString(path: CustomScriptPath): string {
    const start = offset;
    let end = start + 1;
    while (end < text.length && text.charAt(end) !== '"' && text.charAt(end) !== "\n") {
      end += text.charAt(end) === "\\" ? 2 : 1;
    }
    if (text.charAt(end) !== '"') {
      offset = Math.min(end, text.length);
      return fail({ path, expected: ['"'] });
    }
    try {
      const value = JSON.parse(text.slice(start, end + 1)) as string;
      offset = end + 1;
      return value;
    } catch {
      return fail({ path, expected: ["text"] });
    }
  }

  function parseList(path: CustomScriptPath): ScriptValue[] {
    const list: ScriptValue[] = [];
    offset += 1;
    if (takeCharacter("]")) {
      return list;
    }
    do {
      list.push(parseValue([...path, list.length]));
    } while (takeCharacter(","));
    if (!takeCharacter("]")) {
      fail({ path, expected: [",", "]"] });
    }
    return list;
  }

  function parseMember({ target, path }: { target: ScriptObject; path: CustomScriptPath }): void {
    skipWhitespace();
    if (text.charAt(offset) !== '"') {
      fail({ path, expected: ['"'] });
    }
    const keyOffset = offset;
    const key = parseString(path);
    const memberPath = [...path, key];
    if (!takeCharacter(":")) {
      fail({ path: memberPath, expected: [":"] });
    }
    if (Object.hasOwn(target, key)) {
      problems.push({
        code: CustomScriptProblemCode.DUPLICATE_KEY.value,
        path: memberPath,
        ...getPosition({ text, offset: keyOffset }),
      });
    }
    keyOffsets.set(JSON.stringify(memberPath), keyOffset);
    target[key] = parseValue(memberPath);
  }

  function parseObject(path: CustomScriptPath): ScriptObject {
    const target = Object.create(null) as ScriptObject;
    offset += 1;
    if (takeCharacter("}")) {
      return target;
    }
    do {
      parseMember({ target, path });
    } while (takeCharacter(","));
    if (!takeCharacter("}")) {
      fail({ path, expected: [",", "}"] });
    }
    return target;
  }

  function parsePrimitive(path: CustomScriptPath): ScriptValue {
    for (const [literal, value] of LITERALS) {
      if (text.startsWith(literal, offset)) {
        offset += literal.length;
        return value;
      }
    }
    NUMBER_PATTERN.lastIndex = offset;
    const match = NUMBER_PATTERN.exec(text);
    if (match === null) {
      return fail({ path, expected: ["value"] });
    }
    offset += match[0].length;
    return Number(match[0]);
  }

  function parseValue(path: CustomScriptPath): ScriptValue {
    skipWhitespace();
    if (path.length > customScriptLimits.depthMax) {
      throw new JsonFailure({
        code: CustomScriptProblemCode.TOO_DEEP.value,
        path,
        expected: { max: customScriptLimits.depthMax },
        ...getPosition({ text, offset }),
      });
    }
    valueOffsets.set(JSON.stringify(path), offset);
    const character = text.charAt(offset);
    if (character === "{") {
      return parseObject(path);
    }
    if (character === "[") {
      return parseList(path);
    }
    return character === '"' ? parseString(path) : parsePrimitive(path);
  }

  function parseDocument(): ScriptValue {
    const value = parseValue([]);
    skipWhitespace();
    if (offset < text.length) {
      fail({ path: [], expected: [] });
    }
    return value;
  }

  function locate({ path, code }: CustomScriptProblem): { line: number; column: number } {
    const exactKey = JSON.stringify(path);
    const isAboutKey =
      code === CustomScriptProblemCode.UNKNOWN_KEY.value || code === CustomScriptProblemCode.FORBIDDEN_KEY.value;
    let found = isAboutKey ? keyOffsets.get(exactKey) : valueOffsets.get(exactKey);
    for (let length = path.length - 1; found === undefined && length >= 0; length -= 1) {
      found = valueOffsets.get(JSON.stringify(path.slice(0, length)));
    }
    return getPosition({ text, offset: found ?? 0 });
  }

  return { parseDocument, locate, problems };
}

export type ParsedJson =
  | { isParsed: false; problem: CustomScriptProblem }
  | {
      isParsed: true;
      value: ScriptValue;
      problems: CustomScriptProblem[];
      locate: (problem: CustomScriptProblem) => { line: number; column: number };
    };

export function parseJsonWithPositions(text: string): ParsedJson {
  const { parseDocument, locate, problems } = createParser(text);
  try {
    return { isParsed: true, value: parseDocument(), problems, locate };
  } catch (error) {
    if (error instanceof JsonFailure) {
      return { isParsed: false, problem: error.problem };
    }
    throw error;
  }
}
