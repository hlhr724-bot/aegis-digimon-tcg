import type { Cost } from "@aegis/shared/effects/ir/predicates/costs";
import { unifyCondition } from "#api/customCards/suggestion/unifyCondition";
import { isPrintedByCondition } from "#api/engine/effects/interpreter/isPrintedByCondition";

type Fields = Record<string, unknown>;

const watcherKeys: ReadonlySet<string> = new Set(["sourceFilter", "triggerFilter"]);
const fieldEvents: ReadonlySet<unknown> = new Set(["whenPlayed", "whenOneOfYoursDigivolves"]);
const untargetedKinds: ReadonlySet<unknown> = new Set(["Draw", "GainMemory"]);
const handWording = /(?:from|in) your hand/i;
const looseZones: ReadonlySet<unknown> = new Set(["hand", "trash"]);

export function unifyScriptForms<Script>(script: Script): Script {
  return JSON.parse(JSON.stringify(script), (key: string, value: unknown) =>
    Array.isArray(value) ? gateByCost(value) : isFields(value) && !watcherKeys.has(key) ? unifyFields(value) : value,
  ) as Script;
}

function gateByCost(items: readonly unknown[]): readonly unknown[] {
  const [first, ...others] = items;
  if (!isFields(first) || others.length === 0) {
    return items;
  }
  const { cost, optional, abortOnDecline, allowCostWithoutTarget: _, condition, ...action } = first;
  if (!isFields(cost) || optional !== true || abortOnDecline !== true || condition !== undefined) {
    return items;
  }
  const paid = action.kind === "CostGatedBlock" && Array.isArray(action.actions) ? action.actions : [action];
  return [{ kind: "CostGatedBlock", cost, optional, abortOnDecline, actions: [...paid, ...others] }];
}

function unifyFields({ controllerDefault, ...fields }: Fields): Fields {
  const { kind, filter, add, from, cost, actions, sourceFilter } = fields;
  const unified: Fields = {
    ...(controllerDefault !== undefined && { controller: controllerDefault }),
    ...unifyCondition(fields),
  };
  if (unified.optional === false) {
    delete unified.optional;
  }
  if (unified.optional === true && canMissTarget(kind) && isPrintedByCondition(cost as Cost | undefined)) {
    unified.allowCostWithoutTarget = true;
  }
  if (!canMissTarget(kind)) {
    delete unified.allowCostWithoutTarget;
  }
  if (kind === "SecurityManipulation" && fields.op === "addTop") {
    delete unified.toTop;
  }
  if (kind === "SubTrigger" && fieldEvents.has(fields.event) && isFields(sourceFilter)) {
    const { controllerDefault: owner, ...watched } = sourceFilter;
    unified.sourceFilter = { ...(owner !== undefined && { controller: owner }), ...watched };
  }
  if (fields.event === "whenDeletesInBattle" && isFields(unified.sourceFilter)) {
    const { zone, ...watched } = unified.sourceFilter;
    unified.sourceFilter = { ...watched, ...(zone !== "battleArea" && zone !== undefined && { zone }) };
  }
  if (fields.event === "whenSecurityRemoved" && isWatchedSecuritySeat(fields)) {
    delete unified.fireCondition;
  }
  if (fields.event === "whenHandTrashed" && fields.handTrashedController !== undefined) {
    unified.fireCondition ??= { kind: "triggerHandTrashedSeat", seat: fields.handTrashedController };
    delete unified.handTrashedController;
  }
  if (kind === "trash" && isFields(unified.target) && handWording.test(String(fields.raw))) {
    unified.target = { ...unified.target, filter: inZone({ filter: unified.target.filter, zone: "hand" }) };
  }
  if (kind === "CostGatedBlock" && Array.isArray(actions) && actions.length === 1 && isUntargeted(actions[0])) {
    const { actions: _, ...payment } = unified;
    return { ...payment, ...actions[0] };
  }
  if (kind === "RevealAdd" && Array.isArray(add)) {
    unified.add = add.map(unifyRevealed);
    unified.rest = unified.rest === "deckBottomAnyOrder" ? "deckBottom" : unified.rest;
  }
  if (kind === "Trash" && isFields(unified.target)) {
    unified.target = withoutRepeatedHand(unified.target);
  }
  if (kind === "PlayWithoutCost" && isFields(unified.target)) {
    unified.target = withoutPlayedKind(unified.target);
  }
  if (Array.isArray(from) && from.length === 1 && looseZones.has(from[0])) {
    unified.filter = inZone({ filter: unified.filter, zone: from[0] });
    if (kind === "PlayWithoutCost" && isFields(unified.target)) {
      unified.target = { ...unified.target, filter: inZone({ filter: unified.target.filter, zone: from[0] }) };
    }
  }
  if (isFields(filter) && filter.isSelfRef === true && unified.count === 1) {
    unified.isSelf = true;
  }
  return unified;
}

function isWatchedSecuritySeat({ fireCondition, sourceFilter }: Fields): boolean {
  const seat = isFields(sourceFilter) ? (sourceFilter.controller ?? "mine") : "mine";
  return isFields(fireCondition) && fireCondition.kind === "triggerRemovedSecuritySeat" && fireCondition.seat === seat;
}

function canMissTarget(kind: unknown): boolean {
  return kind !== "CostGatedBlock" && !untargetedKinds.has(kind);
}

function isUntargeted(action: unknown): action is Fields {
  return (
    isFields(action) && untargetedKinds.has(action.kind) && action.condition === undefined && action.cost === undefined
  );
}

function inZone({ filter, zone }: { filter: unknown; zone: unknown }): unknown {
  return isFields(filter) ? { ...filter, zone: filter.zone ?? zone } : filter;
}

function unifyRevealed({ orFilters, filter, to = "hand", ...spec }: Fields): Fields {
  const alternatives = Array.isArray(orFilters) ? [filter, ...orFilters].filter(isFields) : [];
  return {
    ...spec,
    to,
    filter: {
      controller: "mine",
      ...(alternatives.length > 1
        ? { or: alternatives.map(({ controller: _, ...alternative }) => alternative) }
        : isFields(filter) && filter),
    },
  };
}

function withoutRepeatedHand({ from, ...target }: Fields): Fields {
  const isRepeated =
    Array.isArray(from) && from.join() === "hand" && isFields(target.filter) && target.filter.zone === "hand";
  return from === undefined || isRepeated ? target : { ...target, from };
}

function withoutPlayedKind(target: Fields): Fields {
  const { kind, ...others } = isFields(target.filter) ? target.filter : {};
  const isAnyPlayed = Array.isArray(kind) && [...kind].sort().join() === "Digimon,Tamer";
  return isAnyPlayed ? { ...target, filter: others } : target;
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
