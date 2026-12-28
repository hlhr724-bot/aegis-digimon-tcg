type Params = { text: string; clause: string; occurrence: number; wording: string };

export function replaceClauseText({ text, clause, occurrence, wording }: Params): string | undefined {
  const pattern = clause
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  const match = [...text.matchAll(new RegExp(pattern, "g"))][occurrence];
  return match && `${text.slice(0, match.index)}${wording}${text.slice(match.index + match[0].length)}`;
}
