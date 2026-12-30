import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";

const TRIGGERS: Record<string, string> = {
  "On Play": "OnPlay",
  "When Attacking": "WhenAttacking",
  "When Moving": "WhenMoving",
};

function readEffect(line: string) {
  const [, timing = "", verb, amount] = /^\[([^\]]+)\] (Draw|Gain) (\d+)/.exec(line) ?? [];
  const trigger = TRIGGERS[timing];
  if (!trigger) {
    return undefined;
  }
  const action =
    verb === "Draw"
      ? { kind: "Draw", controller: "mine", amount: Number(amount) }
      : { kind: "GainMemory", amount: Number(amount) };
  return { trigger, actions: [action] };
}

export function suggestPrintedLines({ effectText = "" }: Record<string, string>) {
  const lines = effectText.split("\n").map((text) => ({ text, effect: readEffect(text) }));
  const effects = lines.flatMap(({ effect }) => (effect ? [effect] : []));
  return {
    script: JSON.stringify({ effects }),
    isComplete: effects.length === lines.length,
    clauses: lines.flatMap(({ text, effect }) => {
      const match = (effect ? CustomClauseMatch.EXACT : CustomClauseMatch.NONE).value;
      return createSuggestion({ clause: { text, match, effectCount: effect ? 1 : 0 } }).clauses;
    }),
  };
}
