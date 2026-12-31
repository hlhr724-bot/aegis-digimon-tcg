const levelRule = /This card is also treated as level (\d+) for \[([^\]]+)\]['’]s assembly/i;

export function readAssemblyLevelRule(text: string): { level: number; assembledName: string } | undefined {
  const [, level, assembledName] = levelRule.exec(text) ?? [];
  return level && assembledName ? { level: Number(level), assembledName: assembledName.trim() } : undefined;
}
