export type LinkCategory = { tokens: string[]; match: "trait" | "name" | "text" } | { minLevel: number };

const namedCategories = [
  { pattern: /^\[Link\]\s*\[([^[\]]+)\]\s*trait\s*:/i, match: "trait" },
  { pattern: /^\[Link\]\s*\[([^[\]]+)\]\s*in text\s*:/i, match: "text" },
  { pattern: /^\[Link\]\s*\[([^[\]]+)\]\s*:/i, match: "name" },
] as const;
const levelCategory = /^\[Link\]\s*Lv\.(\d+)\s*or higher\s*:/i;

export function parseLinkCategory(requirement: string): LinkCategory | undefined {
  for (const { pattern, match } of namedCategories) {
    const token = pattern.exec(requirement)?.[1];
    if (token !== undefined) {
      return { tokens: [token], match };
    }
  }
  const level = levelCategory.exec(requirement)?.[1];
  return level === undefined ? undefined : { minLevel: Number(level) };
}
