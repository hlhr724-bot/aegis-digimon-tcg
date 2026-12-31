import type { SubTriggerAction } from "@aegis/shared/effects/ir/actions/subTrigger";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { getPlacedOptionFilter } from "#api/customCards/suggestion/getPlacedOptionFilter";
import { normalizeSentencePart } from "#api/customCards/suggestion/normalizeSentencePart";
import { readPartWordings } from "#api/customCards/suggestion/readPartWordings";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";

const placedByName = /^when( any of your| one of your| your)?\[\*\]s? ?(?:is|are) placed in (?:the|your) battle area$/;
const placement =
  /^when (?:(any of your|one of your|your|an?) )?\{cards\} (?:is|are) placed in (the|your) battle area$/;
const deletion = /^when (any of your|one of your|your|any) \{cards\} (?:is|are) deleted$/;
const linking = /^when (?:an? )?\{cards\} links? to (?:any of your|one of your|your) \{cards\}$/;
const boardState = /"(?:excludeSelf|suspended|digivolutionCards)"/;

export function readPrintedWatcher(clause: ClauseTemplate): SubTriggerAction | undefined {
  const [name] = clause.values;
  const placed = placedByName.exec(clause.template);
  if (placed && typeof name === "string" && name) {
    const isOwn = Boolean(placed[1]) || clause.template.endsWith("your battle area");
    return {
      kind: "SubTrigger",
      event: "whenOptionPlayed",
      sourceFilter: { ...getPlacedOptionFilter(name), ...(isOwn && { controller: "mine" }) },
      actions: [],
    };
  }
  const [wording] = readPartWordings({ part: SentencePart.ACTION.value, clause });
  if (!wording || wording.values.length > 0 || !wording.phrases[0]) {
    return undefined;
  }
  const template = normalizeSentencePart(wording.template);
  const filter = JSON.parse(wording.phrases[0]) as Filter;
  if (wording.phrases[1]) {
    const host = JSON.parse(wording.phrases[1]) as Filter;
    return linking.test(template) && !boardState.test(wording.phrases[0]) && host.kind?.join() === "Digimon"
      ? {
          kind: "SubTrigger",
          event: "whenLinked",
          sourceFilter: { ...host, controller: "mine" },
          linkedCardFilter: filter,
          actions: [],
        }
      : undefined;
  }
  if (filter.kind?.length === 1 && filter.kind[0] === "Option") {
    const location = placement.exec(template);
    if (location) {
      const isOwn = location[1]?.includes("your") || location[2] === "your";
      return {
        kind: "SubTrigger",
        event: "whenOptionPlayed",
        sourceFilter: { ...filter, ...(isOwn && { controller: "mine" }) },
        actions: [],
      };
    }
    if (filter.playCostOneOf && /^when you use (?:an? )?\{cards\}$/.test(template)) {
      return {
        kind: "SubTrigger",
        event: "whenOptionUsed",
        sourceFilter: { ...filter, controller: "mine" },
        actions: [],
      };
    }
  }
  const owner = deletion.exec(template)?.[1];
  if (owner && filter.kind?.every((kind) => kind === "Digimon" || kind === "Tamer")) {
    return {
      kind: "SubTrigger",
      event: "onDeletionOf",
      sourceFilter: { ...filter, ...(owner !== "any" && { controller: "mine" }) },
      ...(filter.excludeSelf && { notSimultaneous: true }),
      actions: [],
    };
  }
  return undefined;
}
