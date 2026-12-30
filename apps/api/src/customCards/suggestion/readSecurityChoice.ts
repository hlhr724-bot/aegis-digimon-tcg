import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { getPlacedOptionFilter } from "#api/customCards/suggestion/getPlacedOptionFilter";

const chooseCard =
  /^search your security stack\.among (?:it|them),you may place #\[\*\]in (?:the|your) battle area or play #\[\*\]trait tamer card without paying the cost\.then,shuffle your security stack\.if this effect placed or played cards?,<recovery \+#(?:\(deck\))?>$/;

export function readSecurityChoice({ template, values }: ClauseTemplate): Action[] | undefined {
  const [placed, name, played, trait, amount] = values;
  if (
    !chooseCard.test(template) ||
    placed !== 1 ||
    played !== 1 ||
    typeof name !== "string" ||
    !name ||
    typeof trait !== "string" ||
    !trait ||
    typeof amount !== "number" ||
    amount < 1
  ) {
    return undefined;
  }
  const option: Filter = { ...getPlacedOptionFilter(name), controller: "mine", zone: "security" };
  const tamer: Filter = {
    kind: ["Tamer"],
    nameOrTrait: [{ match: "trait", tokens: [trait] }],
    controller: "mine",
    zone: "security",
  };
  return [
    {
      kind: "Search",
      controller: "mine",
      filter: { zone: "security", controllerDefault: "mine" },
      count: "all",
      searchZone: "security",
      to: "revealed",
    },
    {
      kind: "Modal",
      choose: 1,
      optional: true,
      labels: [`Place [${name}]`, `Play a [${trait}] Tamer`],
      optionConditions: [
        { kind: "youHave", filter: option },
        { kind: "youHave", filter: tamer },
      ],
      options: [
        [{ kind: "PlaceInBattleAreaSelf", target: { filter: option, from: ["security"], count: 1 } }],
        [{ kind: "PlayWithoutCost", target: { filter: tamer, count: 1 }, from: ["security"], payCost: false }],
      ],
    },
    { kind: "SecurityManipulation", op: "shuffle", controller: "mine" },
    { kind: "Recover", amount, condition: { kind: "ifThisEffectActed" } },
  ];
}
