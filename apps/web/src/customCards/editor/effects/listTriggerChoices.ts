import { listCustomScriptTriggers } from "@aegis/shared/customCards/script/listCustomScriptTriggers";
import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";
import { capitalizeFirst } from "@/customCards/editor/effects/capitalizeFirst";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";

type TriggerChoice = { value: EffectTrigger; label: string; note?: string };

const COMMON_TRIGGERS: readonly EffectTrigger[] = [
  "OnPlay",
  "WhenDigivolving",
  "WhenAttacking",
  "OnDeletion",
  "YourTurn",
  "AllTurns",
  "OpponentsTurn",
  "Main",
  "Static",
  "StartOfYourMainPhase",
  "EndOfYourTurn",
  "Counter",
];

export function listTriggerChoices(messages: ReadbackMessages): TriggerChoice[] {
  return [...new Set([...COMMON_TRIGGERS, ...listCustomScriptTriggers()])].map((trigger) => {
    const printed = PRINTED_TIMING_LABELS[trigger];
    return {
      value: trigger,
      label: capitalizeFirst(messages[`customCards.readback.value.trigger.${trigger}`] ?? trigger),
      ...(printed !== undefined && { note: `[${printed}]` }),
    };
  });
}
