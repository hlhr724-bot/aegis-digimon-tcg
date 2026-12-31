import { GRANTED_EFFECT_LIBRARY } from "#api/engine/effects/interpreter/grantedEffects";
import type { CardEffect } from "@aegis/shared/effects/ir/card";

type Fields = Record<string, unknown>;

const triggerNames = new Map([
  ["OnDeletion", "onDeletionOf"],
  ["WhenAttacking", "whenAttacking"],
  ["StartOfYourMainPhase", "StartOfYourMainPhase"],
]);
const quotedGrants: ReadonlySet<unknown> = new Set(["effects", "gainEffect", "tokenEffect"]);

export function restateGrantedEffect(action: Fields): Fields {
  const name = getGrantedName(action);
  const granted = name === undefined ? undefined : GRANTED_EFFECT_LIBRARY[name];
  if (granted === undefined || !isSingleEffect(granted)) {
    return action;
  }
  const [watcher, ...others] = granted.actions;
  if (action.kind === "GrantAuraToOpponents" && watcher?.kind === "SubTrigger" && others.length === 0) {
    return { ...action, event: watcher.event, actions: watcher.actions };
  }
  const gainedTrigger = triggerNames.get(granted.trigger);
  if (gainedTrigger === undefined || granted.condition !== undefined || JSON.stringify(granted).includes('"isSelf"')) {
    return isForcedAttack(granted) ? toTriggeredEffect({ action, gainedTrigger: granted.trigger, granted }) : action;
  }
  return toTriggeredEffect({ action, gainedTrigger, granted });
}

function getGrantedName({ kind, grant, tokens, effectText, actions }: Fields): string | undefined {
  if (kind === "GrantStatic" && quotedGrants.has(grant) && Array.isArray(tokens) && tokens.length === 1) {
    return String(tokens[0]);
  }
  return kind === "GrantAuraToOpponents" && actions === undefined && typeof effectText === "string"
    ? effectText
    : undefined;
}

function isSingleEffect(granted: CardEffect | readonly CardEffect[]): granted is CardEffect {
  return !Array.isArray(granted);
}

function isForcedAttack({ trigger, actions }: CardEffect): boolean {
  return trigger === "StartOfYourMainPhase" && actions.every(({ kind }) => kind === "Attack");
}

type Params = { action: Fields; gainedTrigger: string; granted: CardEffect };

function toTriggeredEffect({ action, gainedTrigger, granted }: Params): Fields {
  const { grant: _, tokens: __, effectText: ___, filter, target, duration, ...others } = action;
  return {
    ...others,
    kind: "GainTriggeredEffect",
    target: target ?? { filter: filter ?? { controller: "opponent", kind: ["Digimon"] }, count: "all" },
    gainedTrigger,
    gainedActions: granted.actions.map((gained) =>
      gained.kind === "SecurityManipulation" ? { ...gained, controller: gained.controller ?? "mine" } : gained,
    ),
    duration: duration ?? "untilOpponentTurnEnd",
  };
}
