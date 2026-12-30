const grammarWordsMistakenForBlockedText: ReadonlySet<string> = new Set(["selfDP", "selfDpAtLeast"]);

export function collectCustomScriptTexts(script: string): string[] {
  const texts = new Set<string>();
  const pending: unknown[] = [parseScript(script)];
  while (pending.length > 0) {
    const value = pending.pop();
    if (typeof value === "string" && !grammarWordsMistakenForBlockedText.has(value)) {
      texts.add(value);
    }
    if (typeof value === "object" && value !== null) {
      for (const child of Object.values(value)) {
        pending.push(child);
      }
    }
  }
  return [...texts];
}

function parseScript(script: string): unknown {
  try {
    return JSON.parse(script);
  } catch {
    return undefined;
  }
}
