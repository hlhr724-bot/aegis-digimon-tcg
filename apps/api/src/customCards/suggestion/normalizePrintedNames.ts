type Params = { text: string; officialNames: ReadonlyMap<string, string> };

export function normalizePrintedNames({ text, officialNames }: Params): string {
  return text.replace(
    /\[([^\]]*)\]/g,
    (printed, name: string) => `[${officialNames.get(name.trim().toLowerCase()) ?? printed.slice(1, -1)}]`,
  );
}
