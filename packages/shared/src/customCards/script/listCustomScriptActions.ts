import type { Action, ActionKind } from "#shared/effects/ir/actions/action";
import actionExamples from "./actionExamples.json" with { type: "json" };

export interface CustomScriptActionExample {
  kind: ActionKind;
  cardId: string;
  action: Action;
}

const examples = actionExamples as unknown as Record<string, { cardId: string; action: Action }>;

export function listCustomScriptActions(): CustomScriptActionExample[] {
  return Object.values(examples).map(({ cardId, action }) => ({
    kind: action.kind,
    cardId,
    action: JSON.parse(JSON.stringify(action)) as Action,
  }));
}
