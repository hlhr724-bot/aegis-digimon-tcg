import type { CustomScriptProblem } from "@aegis/shared/customCards/script/CustomScriptProblem";

type Params = { text: string; problem: CustomScriptProblem };

const JSON_STRING = /"(?:\\.|[^"\\\n])*"/y;

export function fixScriptProblem({ text, problem }: Params): string | undefined {
  const { line, column, suggestion } = problem;
  if (line === undefined || column === undefined || suggestion === undefined) {
    return undefined;
  }
  const lineStart = text
    .split("\n")
    .slice(0, line - 1)
    .reduce((length, current) => length + current.length + 1, 0);
  const start = lineStart + column - 1;
  JSON_STRING.lastIndex = start;
  const match = JSON_STRING.exec(text);
  return match
    ? `${text.slice(0, start)}${JSON.stringify(suggestion)}${text.slice(start + match[0].length)}`
    : undefined;
}
