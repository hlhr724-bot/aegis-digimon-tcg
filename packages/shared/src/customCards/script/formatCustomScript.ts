import { getAuthorScript, type AuthorScript } from "#shared/customCards/script/getAuthorScript";
import type { CompiledCard } from "#shared/effects/ir/card";

export function formatCustomScript(script: CompiledCard | AuthorScript): string {
  return `${JSON.stringify(getAuthorScript(script), null, 2)}\n`;
}
