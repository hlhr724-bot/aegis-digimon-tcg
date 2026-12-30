import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";

export function printClauseTemplate({ template, values }: ClauseTemplate): string {
  let slot = 0;
  return template.replace(/#|\[\*\]/g, (token) => {
    const value = values[slot];
    slot += 1;
    return token === "#" ? String(value) : `[${String(value)}]`;
  });
}
