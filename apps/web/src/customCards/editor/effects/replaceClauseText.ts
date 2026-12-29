export type ClausePosition = { clause: string; previousClauses: readonly string[] };

type Params = ClausePosition & { text: string; wording: string };

function getClausePattern(clause: string): RegExp {
  const pattern = clause
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  return new RegExp(pattern);
}

export function replaceClauseText({ text, clause, previousClauses, wording }: Params): string | undefined {
  let start = 0;
  let end = 0;
  for (const sentence of [...previousClauses, clause]) {
    const match = getClausePattern(sentence).exec(text.slice(end));
    if (!match || !match[0]) {
      return undefined;
    }
    start = end + match.index;
    end = start + match[0].length;
  }
  const before = text.slice(0, start);
  const after = text.slice(end);
  if (wording !== "") {
    return `${before}${wording}${after}`;
  }
  const kept = [before.trimEnd(), after.trimStart()].filter((part) => part !== "");
  const isOwnLine = /\n\s*$/.test(before) || /^\s*\n/.test(after);
  return kept.join(isOwnLine ? "\n" : " ");
}
