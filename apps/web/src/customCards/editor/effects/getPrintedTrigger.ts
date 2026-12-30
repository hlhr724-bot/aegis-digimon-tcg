import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";
import { listCustomScriptTriggers } from "@aegis/shared/customCards/script/listCustomScriptTriggers";

export function getPrintedTrigger(sentence: string): EffectTrigger | undefined {
  const markers = [...sentence.matchAll(/\[([^\]]+)\]/g)].map((match) => match[1]?.toLowerCase());
  return markers
    .map((marker) =>
      listCustomScriptTriggers().find((trigger) => PRINTED_TIMING_LABELS[trigger]?.toLowerCase() === marker),
    )
    .find((trigger) => trigger !== undefined);
}
