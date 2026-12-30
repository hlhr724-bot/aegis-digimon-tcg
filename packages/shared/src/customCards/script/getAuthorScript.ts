import type { CompiledCard } from "#shared/effects/ir/card";

export type AuthorScript = Omit<CompiledCard, "cardId" | "coverage" | "residual">;

const BOOKKEEPING_KEYS: ReadonlySet<string> = new Set(["cardId", "coverage", "residual"]);

export function getAuthorScript(script: CompiledCard | AuthorScript): AuthorScript {
  const authorEntries = Object.entries(script).filter(([key]) => !BOOKKEEPING_KEYS.has(key));
  return Object.fromEntries(authorEntries) as unknown as AuthorScript;
}
