import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { ZoneRef } from "@aegis/shared/effects/ir/filters/zones";
import { getPlacedOptionFilter } from "#api/customCards/suggestion/getPlacedOptionFilter";
import { normalizeSentencePart } from "#api/customCards/suggestion/normalizeSentencePart";
import type { PartWording } from "#api/customCards/suggestion/readPartWordings";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";

const optionPlacement = /^(you may )?place #\[\*\]from (hand or trash|trash|hand) in (?:the|your) battle area$/;
const placedWin = /^if your battle area has # or more placed\[\*\]s?,you win the game$/;
const securityPlacement =
  /^(you may )?place # \{cards\} from (hand or trash|trash|hand) as your (top|bottom) security card$/;
const reveal =
  /^reveal the top # cards? of your deck\.add # \{cards\} among them to hand\.return the rest to the (top|bottom) of the deck$/;

type Params = PartWording & { part: SentencePart };

export function readPrintedAction({ part, template, values, phrases }: Params): Action | undefined {
  const [count, second] = values;
  if (typeof count !== "number" || count < 1 || phrases.length > 1) {
    return undefined;
  }
  const text = normalizeSentencePart(template);
  const filter: Filter | undefined = phrases[0] ? JSON.parse(phrases[0]) : undefined;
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
