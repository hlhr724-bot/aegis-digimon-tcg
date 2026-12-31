import type { CardDefinition } from "@aegis/shared/cards/types";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { restateCostReduction } from "#api/customCards/suggestion/restateCostReduction";
import { restateGrantedEffect } from "#api/customCards/suggestion/restateGrantedEffect";
import { restateOwnReferences } from "#api/customCards/suggestion/restateOwnReferences";
import { restateTamerDigivolution } from "#api/customCards/suggestion/restateTamerDigivolution";

type Fields = Record<string, unknown>;
type Params = { effect: CardEffect; definition: Pick<CardDefinition, "cardId" | "nameEn" | "effectText"> };

const continuousTriggers: ReadonlySet<string> = new Set(["Static", "AllTurns", "YourTurn", "OpponentsTurn"]);
const eventKinds: ReadonlySet<unknown> = new Set(["SubTrigger", "Replacement"]);
const intoKeys: ReadonlySet<string> = new Set(["controller", "controllerDefault", "kind", "nameOrTrait", "zone"]);

const playsOneCard = /when you (?:would )?play 1 digimon/i;

export function restateEffect({ effect, definition }: Params): CardEffect {
  const { nameEn, effectText = "" } = definition;
  const isContinuous = continuousTriggers.has(effect.trigger);
  const isOwnName = (value: unknown) =>
    isFields(value) &&
    Array.isArray(value.tokens) &&
    value.tokens.join().toLowerCase() === nameEn.toLowerCase() &&
    (value.match === "name" || value.match === "nameExact");

  const isOwnNameFilter = (filter: unknown) =>
    isFields(filter) &&
    Object.keys(filter).every((key) => intoKeys.has(key)) &&
    Array.isArray(filter.nameOrTrait) &&
    filter.nameOrTrait.length === 1 &&
    isOwnName(filter.nameOrTrait[0]);

  const restated = JSON.parse(JSON.stringify(effect), (_, original: unknown) => {
    if (!isFields(original)) {
      return original;
    }
    const value = restateOwnReferences({ value: original, definition });
    if (Array.isArray(value.forms) && value.nameOrTrait === undefined) {
      const { forms, ...filter } = value;
      return { ...filter, nameOrTrait: [{ tokens: forms as string[], match: "trait" }] };
    }
    if (value.kind === "TrashDigivolution" && value.scope === "acrossDigimon" && isFields(value.target)) {
      return { ...value, target: { ...value.target, count: "all" } };
    }
    const { nameOrTrait, ...others } = value;
    if (value.isSelfRef === true && value.zone !== "digivolutionCards" && Array.isArray(nameOrTrait)) {
      return nameOrTrait.every(isOwnName) ? others : value;
    }
    if (value.kind === "Digivolve" && value.source === "triggerSource" && isOwnNameFilter(value.into)) {
      return { ...value, into: { isSelfRef: true } };
    }
    if (value.kind === "youHaveGreenLevelAtLeastInBattle") {
      return {
        kind: "youHave",
        filter: {
          controllerDefault: "mine",
          kind: ["Digimon"],
          colors: ["Green"],
          levelComparison: { op: "gte", value: value.value },
        },
      };
    }
    if (value.kind === "PlaceUnder" && value.asDigiXrosMaterial === true) {
      return {
        kind: "DigiXrosMaterialZoneExpansion",
        zones: ["underTamers"],
        duration: "forTheTurn",
        cost: value.cost,
      };
    }
    if (value.totalDpCapFromSourceDp === true) {
      return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "totalDpCap"));
    }
    if (opensDigiXrosZones(value) && isFields(value.sourceFilter) && playsOneCard.test(effectText)) {
      return { ...value, sourceFilter: { ...value.sourceFilter, count: 1 } };
    }
    if (eventKinds.has(value.kind) && Array.isArray(value.actions)) {
      return { ...value, actions: value.actions.map(restateGrantedEffect) };
    }
    return isContinuous ? value : restateGrantedEffect(value);
  }) as Fields;
  return restateTamerDigivolution({ effect: restateCostReduction(restated) as unknown as CardEffect, definition });
}

function opensDigiXrosZones({ event, actions }: Fields): boolean {
  return (
    event === "wouldBePlayed" &&
    Array.isArray(actions) &&
    actions.some((action) => isFields(action) && action.kind === "DigiXrosMaterialZoneExpansion")
  );
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
