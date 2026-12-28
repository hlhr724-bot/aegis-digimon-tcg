import { officialScriptGrammar } from "#shared/customCards/script/officialScriptGrammar";
import type { EffectTrigger } from "#shared/effects/ir/triggers";

export function listCustomScriptTriggers(): EffectTrigger[] {
  const values = officialScriptGrammar.families.CardEffect?.variants[""]?.keys.trigger?.values ?? [];
  return [...values] as EffectTrigger[];
}
