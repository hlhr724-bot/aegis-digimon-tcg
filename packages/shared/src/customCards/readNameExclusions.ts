const exclusionRule = /[[(]Rule[\])]\s*Name:\s*Not treated as including ((?:\[[^\]]+\](?:, and |, | and |\/)?)+)/i;

export function readNameExclusions(text: string): string[] {
  return [...(exclusionRule.exec(text)?.[1] ?? "").matchAll(/\[([^\]]+)\]/g)].map(([, name = ""]) => name.trim());
}
