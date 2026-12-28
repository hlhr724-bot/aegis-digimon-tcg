import { REFERENCE_ROLES } from "./referenceRoles.mjs";

const UNAVAILABLE_FRAGMENTS = ['"asDigiXrosMaterial"', '"mode":"reduceCost"', '"cardId"'];
const RESULT_CONDITION = /"kind":"(?:ifThisEffect|lastTarget|lastDeleted|lastEffect|lastTrashed|lastSuspended|trigger)/;
const ACTIVE_FLAG = /"(?:sameTarget|requiresDelayArmed|amongPreviousSearch|deletedByThisEffect)":true/;
const ROLES = Object.entries(REFERENCE_ROLES);

function collectReferences(value, key, found) {
  if (Array.isArray(value)) {
    value.forEach((item) => collectReferences(item, key, found));
  } else if (value !== null && typeof value === "object") {
    Object.entries(value).forEach(([childKey, child]) => collectReferences(child, childKey, found));
  } else if (typeof value === "string") {
    const role = ROLES.find(([, keys]) => keys.includes(key))?.[0];
    found[role]?.add(value);
  }
  return found;
}

function getPenalty({ action, text, builtInReferences }) {
  const { reads, binds } = collectReferences(action, "", { reads: new Set(), binds: new Set() });
  if ([...reads].some((reference) => !binds.has(reference) && !builtInReferences.includes(reference))) {
    return undefined;
  }
  return (
    (RESULT_CONDITION.test(text) || ACTIVE_FLAG.test(text) ? 100000 : 0) + (binds.size > 0 ? 10000 : 0) + text.length
  );
}

function removeKey(value, key) {
  if (Array.isArray(value)) {
    return value.map((item) => removeKey(item, key));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([childKey]) => childKey !== key)
      .map(([childKey, child]) => [childKey, removeKey(child, key)]),
  );
}

export function buildActionExamples({ actions, builtInReferences }) {
  const best = new Map();
  const detachedActions = actions.map(({ cardId, action }) => ({
    cardId,
    action: removeKey(action, "fromSelectionRef"),
    isDetached: true,
  }));
  for (const { cardId, action, isDetached } of [...actions, ...detachedActions]) {
    if (isDetached && best.has(action.kind)) {
      continue;
    }
    const text = JSON.stringify(action);
    if (UNAVAILABLE_FRAGMENTS.some((fragment) => text.includes(fragment))) {
      continue;
    }
    const penalty = getPenalty({ action, text, builtInReferences });
    if (penalty !== undefined && penalty < (best.get(action.kind)?.penalty ?? Infinity)) {
      best.set(action.kind, { penalty, cardId, action });
    }
  }
  return Object.fromEntries(
    [...best]
      .sort(([left], [right]) => (left < right ? -1 : 1))
      .map(([kind, { cardId, action }]) => [kind, { cardId, action }]),
  );
}
