import type { Action, ActionKind } from "#shared/effects/ir/actions/action";
import { customScriptActionExamplesText } from "#shared/customCards/script/customScriptActionExamplesText";

export interface CustomScriptActionExample {
  kind: ActionKind;
  cardId: string;
  action: Action;
}

const examples = JSON.parse(customScriptActionExamplesText) as Record<string, { cardId: string; action: Action }>;

export function listCustomScriptActions(): CustomScriptActionExample[] {
  return Object.values(examples).map(({ cardId, action }) => ({
    kind: action.kind,
    cardId,
    action: JSON.parse(JSON.stringify(action)) as Action,
  }));
}
