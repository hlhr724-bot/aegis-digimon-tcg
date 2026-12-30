export function normalizeCustomKeywordName(name: string): string {
  return name
    .normalize("NFKC")
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "")
    .toLowerCase();
}
