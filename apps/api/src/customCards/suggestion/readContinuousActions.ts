import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { Filter, Target } from "@aegis/shared/effects/ir/filters/filter";
import type { Keyword } from "@aegis/shared/effects/ir/keywords";
import type { PartWording } from "#api/customCards/suggestion/readPartWordings";

const abilities: readonly Keyword[] = [
  "Blocker",
  "Guard",
  "Piercing",
  "Reboot",
  "Jamming",
  "Rush",
  "Raid",
  "Retaliation",
  "Alliance",
  "Evade",
  "Collision",
  "Barrier",
];
const grant = /^all (?:of )?your ?\{cards\} ?gain(<[^<>]+>(?:(?:,|,?and)<[^<>]+>)*)$/;
const protection =
  /^when any of your ?\{cards\} ?would leave the battle area other than by your effects,by deleting # of your ?\{cards\} ?,they don't leave$/;
const topTrashed =
  /^when this digimon's top stacked cards? (?:is|are) trashed,(?:it|this digimon) may attack without suspending$/;

type Params = PartWording & { isAllTurns?: boolean };
export function readContinuousActions({ template, values, phrases, isAllTurns }: Params): Action[] | undefined {
  if (topTrashed.test(template)) {
    return [
      {
        kind: "SubTrigger",
        event: "whenDigimonTopTrashed",
        sourceFilter: { isSelfRef: true },
        actions: [
          {
            kind: "Attack",
            target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
            withoutSuspending: true,
            optional: true,
          },
        ],
      },
    ];
  }
  const [affected, payment] = phrases.map((phrase): Filter => JSON.parse(phrase));
  if (!affected?.kind?.length || !affected.kind.every((kind) => kind === "Digimon" || kind === "Tamer")) {
    return undefined;
  }
  const target: Target = { filter: { ...affected, controller: "mine" }, count: "all" };
  const keywords = grant.exec(template)?.[1];
  if (
    isAllTurns &&
    keywords &&
    phrases.length === 1 &&
    values.length === 0 &&
    affected.kind.length === 1 &&
    affected.kind[0] === "Digimon"
  ) {
    const actions: Action[] = [];
    for (const [, name] of keywords.matchAll(/<([^<>]+)>/g)) {
      const keyword = abilities.find((ability) => ability.toLowerCase() === name);
      if (!keyword) {
        return undefined;
      }
      actions.push({ kind: "GainKeyword", keyword: { keyword }, target, duration: "permanent" });
    }
    return actions;
  }
  if (protection.test(template) && values[0] === 1 && payment?.kind?.length === 1 && payment.kind[0] === "Tamer") {
    return [
      {
        kind: "Replacement",
        event: "wouldLeavePlay",
        mode: "prevent",
        optional: true,
        affectsAll: true,
        leaveCause: "otherThanYourEffect",
        sourceFilter: target.filter,
        target,
        cost: { kind: "deleteOwn", target: { count: 1, filter: { ...payment, controller: "mine" } } },
      },
    ];
  }
  return undefined;
}
