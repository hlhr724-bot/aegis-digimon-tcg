const contextSizes = [
  [6, 3],
  [3, 3],
  [6, 1],
  [2, 3],
  [1, 3],
  [3, 2],
  [2, 1],
  [4, 0],
] as const;

export function listSlotContexts(templateKey: string): string[][] {
  const template = templateKey.slice(templateKey.indexOf(":") + 1);
  const words = template.match(/\[[^\]]*\]|#|[a-z0-9'+-]+|[^\sa-z0-9]/g) ?? [];
  return words.flatMap((word, position) =>
    word === "#" || word === "[*]"
      ? [
          contextSizes.map(([before, after]) =>
            [
              words.slice(Math.max(0, position - before), position).join(" "),
              word,
              words.slice(position + 1, position + 1 + after).join(" "),
            ].join("|"),
          ),
        ]
      : [],
  );
}
