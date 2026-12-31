import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { ZoneRef } from "@aegis/shared/effects/ir/filters/zones";
import { getPlacedOptionFilter } from "#api/customCards/suggestion/getPlacedOptionFilter";
import { normalizeSentencePart } from "#api/customCards/suggestion/normalizeSentencePart";
import type { PartWording } from "#api/customCards/suggestion/readPartWordings";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";

const optionPlacement = /^(you may )?place #\[\*\]from (hand or trash|trash|hand) in (?:the|your) battle area$/;
const placedWin = /^if your battle area has # or more placed\[\*\]s?,you win the game$/;
const returnPair = /^by returning #\[\*\]and #\[\*\]from trash to the (top|bottom) of the deck$/;
const playNamed = /^you may play #\[\*\]from (hand or trash|trash|hand) without paying the cost$/;
const playOrUse =
  /^you may play or use # \{cards\} from (hand or trash|trash|hand) (with the cost reduced by #|without paying the cost)$/;
const returnToDeck = /^(?:place|return) # of your opponent's \{cards\} (?:at|to) the (top|bottom) of the deck$/;
const securityPlacement =
  /^(you may )?place # \{cards\} from (hand or trash|trash|hand) as your (top|bottom) security card$/;
const reveal =
  /^reveal the top # cards? of your deck\.add # \{cards\} among them to hand\.return the rest to the (top|bottom) of the deck$/;

type Params = PartWording & { part: SentencePart };

export function readPrintedAction({ part, template, values, phrases }: Params): Action | undefined {
  const text = normalizeSentencePart(template);
  const [first, second] = values;
  const count =
    first ??
    (part === SentencePart.ACTION.value && /\b(?:draw|draws) (?:a card|one(?: card)?)$/.test(text) ? 1 : undefined);
  if (typeof count !== "number" || count < 1 || phrases.length > 1) {
    return undefined;
  }
  const filter: Filter | undefined = phrases[0] ? JSON.parse(phrases[0]) : undefined;
  if (part === SentencePart.COST.value && !filter && count === 1 && values[2] === 1) {
    const destination = returnPair.exec(text)?.[1];
    const other = values[3];
    if (
      destination &&
      typeof second === "string" &&
      second &&
      typeof other === "string" &&
      other &&
      second.toLowerCase() !== other.toLowerCase()
    ) {
      return {
        kind: "CostGatedBlock",
        cost: {
          kind: "return",
          target: {
            filter: {
              zone: "trash",
              controller: "mine",
              nameOrTrait: [{ match: "nameExact", tokens: [second, other] }],
            },
            count: 2,
            distinctNames: true,
          },
          to: destination === "bottom" ? "deckBottom" : "deckTop",
        },
        actions: [],
      };
    }
  }
  if (part === SentencePart.PAID_CHOICE.value && !filter && typeof second === "string" && second) {
    const source = playNamed.exec(text)?.[1];
    if (source) {
      return {
        kind: "PlayWithoutCost",
        target: { filter: { controller: "mine", nameOrTrait: [{ match: "nameExact", tokens: [second] }] }, count },
        from: getZones(source),
        payCost: false,
      };
    }
  }
  if (
    (part === SentencePart.ACTION.value || part === SentencePart.PAID_CHOICE.value) &&
    filter &&
    !filter.kind &&
    count === 1
  ) {
    const [, source, payment] = playOrUse.exec(text) ?? [];
    const isReduced = payment !== "without paying the cost";
    if (source && (!isReduced || typeof second === "number")) {
      const cards: Filter = { ...filter, controller: "mine" };
      const terms = {
        from: getZones(source),
        payCost: isReduced,
        ...(isReduced && { reduceCostBy: Number(second) }),
        optional: true,
      };
      return {
        kind: "Modal",
        choose: 1,
        options: [
          [
            {
              kind: "PlayWithoutCost",
              target: { filter: { ...cards, kind: ["Digimon", "Tamer"] }, count },
              ...terms,
            },
          ],
          [{ kind: "UseOptionWithoutCost", filter: { ...cards, kind: ["Option"] }, ...terms }],
        ],
      };
    }
  }
  if (part === SentencePart.CONDITION.value && filter && text === "if you have # or more {cards} from trash") {
    return {
      kind: "ConditionalBranch",
      condition: { kind: "youHave", count, filter: { ...filter, controller: "mine", zone: "trash" } },
      ifTrue: [],
    };
  }
  if (part === SentencePart.COST.value && text === "by deleting # of your {cards}" && filter && isPermanent(filter)) {
    return {
      kind: "CostGatedBlock",
      cost: { kind: "deleteOwn", target: { count, filter: { ...filter, controller: "mine" } } },
      actions: [],
    };
  }
  if (part !== SentencePart.ACTION.value) {
    return undefined;
  }
  if (!filter) {
    if (/^(?:you (?:may )?)?(?:draw (?:\+?#(?: cards?)?|a card|one(?: card)?)|<draw #>)$/.test(text)) {
      return {
        kind: "Draw",
        controller: "mine",
        amount: count,
        ...(text.startsWith("you may ") && { optional: true }),
      };
    }
    if (/^(?:your )?opponent draws (?:#(?: cards?)?|a card|one(?: card)?)$/.test(text)) {
      return { kind: "Draw", controller: "opponent", amount: count };
    }
    if (/^(?:you )?gain # memory$/.test(text)) {
      return { kind: "GainMemory", amount: count };
    }
    if (text === "trash # of your opponent's security cards") {
      return { kind: "SecurityManipulation", op: "trashTop", controller: "opponent", amount: count };
    }
    if (typeof second !== "string" || !second) {
      return undefined;
    }
    const placed: Filter = { ...getPlacedOptionFilter(second), controller: "mine" };
    if (placedWin.test(text)) {
      return { kind: "WinGame", winner: "controller", condition: { kind: "youHave", count, filter: placed } };
    }
    const placement = optionPlacement.exec(text);
    if (placement) {
      return {
        kind: "PlaceInBattleAreaSelf",
        target: { count, filter: placed, from: getZones(placement[2]) },
        ...(placement[1] && { optional: true }),
      };
    }
    return undefined;
  }
  const position = returnToDeck.exec(text)?.[1];
  if (position && isPermanent(filter)) {
    return {
      kind: "Return",
      target: { count, filter: { ...filter, controller: "opponent" } },
      to: position === "top" ? "deckTop" : "deckBottom",
      ...(count > 1 && { order: "any" }),
    };
  }
  if (/^you may return # \{cards\} from trash to hand(?: to hand)?$/.test(text)) {
    return {
      kind: "Return",
      target: { count, filter: { ...filter, controller: "mine", zone: "trash" } },
      from: ["trash"],
      to: "hand",
      optional: true,
    };
  }
  const deck = reveal.exec(text);
  if (deck && typeof second === "number" && second > 0 && second <= count) {
    return {
      kind: "RevealAdd",
      revealCount: count,
      add: [{ filter, count: second, to: "hand" }],
      rest: deck[1] === "top" ? "deckTop" : "deckBottom",
    };
  }
  const placement = securityPlacement.exec(text);
  if (placement) {
    return {
      kind: "SecurityManipulation",
      op: "placeAsSecurity",
      controller: "mine",
      source: { count, filter: { ...filter, controller: "mine" } },
      from: getZones(placement[2]),
      toTop: placement[3] === "top",
      ...(placement[1] && { optional: true }),
    };
  }
  if (text === "delete # of your {cards}" && isPermanent(filter)) {
    return { kind: "Delete", target: { count, filter: { ...filter, controller: "mine" } } };
  }
  return undefined;
}

function isPermanent(filter: Filter): boolean {
  return filter.kind?.every((kind) => kind === "Digimon" || kind === "Tamer") === true;
}

function getZones(source: string | undefined): ZoneRef[] {
  if (source === "hand or trash") {
    return ["hand", "trash"];
  }
  return source === "hand" ? ["hand"] : ["trash"];
}
