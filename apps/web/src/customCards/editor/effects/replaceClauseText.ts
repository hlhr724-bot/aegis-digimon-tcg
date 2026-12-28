type Params = { text: string; clause: string; occurrence: number; wording: string };

export function replaceClauseText({ text, clause, occurrence, wording }: Params): string | undefined {
  const pattern = clause
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  const match = [...text.matchAll(new RegExp(pattern, "g"))][occurrence];
  if (match === undefined) {
    return undefined;
  }
  const before = text.slice(0, match.index);
  const after = text.slice(match.index + match[0].length);
  if (wording !== "") {
    return `${before}${wording}${after}`;
  }
  const kept = [before.trimEnd(), after.trimStart()].filter((part) => part !== "");
  const isOwnLine = /\n\s*$/.test(before) || /^\s*\n/.test(after);
  return kept.join(isOwnLine ? "\n" : " ");
}
