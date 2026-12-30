import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import { customKeywordTriggers } from "@aegis/shared/customCards/script/customKeywordTriggers";
import { listCustomScriptTriggers } from "@aegis/shared/customCards/script/listCustomScriptTriggers";
import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";
import { capitalizeFirst } from "@/customCards/editor/effects/capitalizeFirst";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";

type Params = { messages: ReadbackMessages; rules?: CustomScriptRules };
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

export function listTriggerChoices({ messages, rules }: Params): TriggerChoice[] {
  const triggers = [...new Set([...COMMON_TRIGGERS, ...listCustomScriptTriggers()])];
  const keywordTriggers: readonly EffectTrigger[] = customKeywordTriggers;
  const usable = rules?.isKeywordBody ? triggers.filter((trigger) => keywordTriggers.includes(trigger)) : triggers;
  return usable.map((trigger) => {
    const printed = PRINTED_TIMING_LABELS[trigger];
    return {
      value: trigger,
      label: capitalizeFirst(messages[`customCards.readback.value.trigger.${trigger}`] ?? trigger),
      ...(printed !== undefined && { note: `[${printed}]` }),
    };
  });
}
