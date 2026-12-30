import { listCustomScriptTriggers } from "#shared/customCards/script/listCustomScriptTriggers";
import { PRINTED_TIMING_LABELS } from "#shared/effects/printedClauses";
import type { EffectFrequency, EffectTrigger } from "#shared/effects/ir/triggers";

const events: ReadonlySet<EffectTrigger> = new Set([
  "OnPlay",
  "WhenDigivolving",
  "WhenAttacking",
  "OnDeletion",
  "EndOfAttack",
  "StartOfYourTurn",
  "EndOfYourTurn",
  "StartOfOpponentsTurn",
  "EndOfOpponentsTurn",
  "StartOfYourMainPhase",
  "StartOfOpponentsMainPhase",
  "EndOfAllTurns",
  "WhenMoving",
  "WhenLinking",
]);
const triggers = new Map(
  listCustomScriptTriggers()
    .filter((trigger) => events.has(trigger))
    .map((trigger) => [PRINTED_TIMING_LABELS[trigger]?.toLowerCase(), trigger]),
);
const limits = new Map<string, EffectFrequency>([
  ["once per turn", "OncePerTurn"],
  ["twice per turn", "TwicePerTurn"],
]);

type Timing = { triggers: EffectTrigger[]; frequency?: EffectFrequency };

export function readPrintedTiming(text: string): Timing | undefined {
  const prefix = /^(?:\s*\[[^\]]+\])+/.exec(text)?.[0];
  if (!prefix) {
    return undefined;
  }
  const labels = [...prefix.matchAll(/\[([^\]]+)\]/g)].map((match) =>
    match[1]!.trim().toLowerCase().replaceAll("’", "'"),
  );
  const frequency = limits.get(labels.at(-1) ?? "");
  if (frequency) {
    labels.pop();
  }
  const found: EffectTrigger[] = [];
  for (const label of labels) {
    const trigger = triggers.get(label);
    if (!trigger || found.includes(trigger)) {
      return undefined;
    }
    found.push(trigger);
  }
  return found.length ? { triggers: found, ...(frequency && { frequency }) } : undefined;
}
