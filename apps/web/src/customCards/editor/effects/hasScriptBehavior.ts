import { readCustomScript } from "@aegis/shared/customCards/script/readCustomScript";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getEffectDetails } from "@/customCards/editor/effects/getEffectDetails";

export function hasScriptBehavior(script: CompiledCard): boolean {
  const { effects, printedOnly, cardDetails } = readCustomScript(script);
  return (
    cardDetails.length > 0 ||
    printedOnly.length > 0 ||
    effects.some((effect) => effect.actions.length > 0 || getEffectDetails(effect).length > 0)
  );
}
