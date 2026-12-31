import type { CardDefinition } from "@aegis/shared/cards/types";
import { getCardDefinition } from "@aegis/shared/cards/registry";

type Fields = Record<string, unknown>;
type Params = { value: Fields; definition: Pick<CardDefinition, "cardId" | "nameEn" | "effectText"> };

const officialOnlyKeys: ReadonlySet<string> = new Set(["borrowedEffectOverrides", "digiXrosSourceMaterialName"]);
const printedCost = /\bcost of \d/i;

export function restateOwnReferences({ value, definition }: Params): Fields {
  const { cardId, nameEn, effectText = "" } = definition;
  if (value.kind === "CostModifier" && isFields(value.into) && isOwnCard({ filter: value.into, cardId, nameEn })) {
    const { into: _, ...others } = value;
    return others;
  }
  if (value.cardId === cardId) {
    return { isSelfRef: true };
  }
  if (value.kind === "triggerPlayedByEffectSource" && typeof value.sourceCardId === "string") {
    const sourceName = getCardDefinition(value.sourceCardId)?.nameEn ?? "";
    return { kind: value.kind, filter: { nameOrTrait: [{ tokens: [sourceName], match: "nameExact" }] } };
  }
  if (value.kind === "PlaceUnder" && isFields(value.mixedSources) && value.mixedSources.sourcePermanent === true) {
    const target = value.target as Fields;
    const names = target.requiredNamesExact as string[];
    return { ...value, target: { ...target, requiredNamesExact: names.filter((name) => name !== nameEn) } };
  }
  if (value.kind === "DigivolveViaPlacement" && !printedCost.test(effectText)) {
    const { cost: _, ...others } = value;
    return others;
  }
  if (value.kind === "Digivolve" && value.virtualBase !== undefined && !printedCost.test(effectText)) {
    const { costOverride: _, ...others } = value;
    return others;
  }
  if (isFields(value.underFilter) && value.underFilter.isTriggerSource === true) {
    const { colors: _, ...underFilter } = value.underFilter;
    return { ...value, underFilter };
  }
  if (value.kind === "allOf" && Array.isArray(value.conditions)) {
    return { ...value, conditions: value.conditions.filter((condition) => !isAffordableCost(condition)) };
  }
  if (Object.keys(value).some((key) => officialOnlyKeys.has(key))) {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !officialOnlyKeys.has(key)));
  }
  return value;
}

type OwnCardParams = { filter: Fields; cardId: string; nameEn: string };

function isOwnCard({ filter, cardId, nameEn }: OwnCardParams): boolean {
  const ownName = JSON.stringify({ nameOrTrait: [{ tokens: [nameEn], match: "nameExact" }] });
  return filter.cardId === cardId || JSON.stringify(filter) === ownName;
}

function isAffordableCost(condition: unknown): boolean {
  return isFields(condition) && condition.kind === "memoryAtLeast" && Number(condition.value) < 0;
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
