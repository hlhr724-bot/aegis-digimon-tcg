import type { ScriptNode } from "@aegis/shared/customCards/script/checkScriptGrammar";
import type { ScriptPlace } from "@aegis/shared/customCards/script/listScriptPlaces";
import { ScriptPlaceKind } from "@aegis/shared/customCards/script/ScriptPlaceKind";

const PHRASE_FAMILIES: ReadonlySet<string | undefined> = new Set(["Target", "Target+includeRef", "Condition"]);

export function getPlaceNode({ kind, node, parent }: ScriptPlace): ScriptNode {
  const isPartOfPhrase = kind === ScriptPlaceKind.CARDS.value && PHRASE_FAMILIES.has(parent?.familyName);
  return isPartOfPhrase && parent !== undefined ? parent : node;
}
