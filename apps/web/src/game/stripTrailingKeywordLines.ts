export function stripTrailingKeywordLines(text: string): string {
  return text.replace(/(?:\n\s*[＜<≪《][^\n]*)+\s*$/, "").trim();
}
