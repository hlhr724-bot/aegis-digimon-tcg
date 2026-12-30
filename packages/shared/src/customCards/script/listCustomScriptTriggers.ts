import { customScriptGrammar } from "#shared/customCards/script/customScriptGrammar";
import type { EffectTrigger } from "#shared/effects/ir/triggers";

export function listCustomScriptTriggers(): EffectTrigger[] {
  const values = customScriptGrammar.families.CardEffect?.variants[""]?.keys.trigger?.values ?? [];
  return [...values] as EffectTrigger[];
}
