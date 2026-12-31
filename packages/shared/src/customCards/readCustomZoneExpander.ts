import { effectiveStaticTraits, sameTrait } from "#shared/cards/effectiveTraits";
import type { CardDefinition } from "#shared/cards/types";
import type { DigiXrosZoneExpander } from "#shared/cards/zoneExpanders";
import type { CardEffect } from "#shared/effects/ir/card";
import type { Filter } from "#shared/effects/ir/filters/filter";

const anyNumberOfCards = 100;
const readFilters: ReadonlySet<string> = new Set([
  "controller",
  "controllerDefault",
  "count",
  "kind",
  "colors",
  "nameOrTrait",
  "hasDigiXrosRequirement",
  "hasDigiXrosRequirements",
]);

export function readCustomZoneExpander(effects: readonly CardEffect[]): DigiXrosZoneExpander | undefined {
  for (const { trigger, actions } of effects) {
    for (const action of actions) {
      const expansion =
        action.kind === "Replacement" && action.event === "wouldBePlayed"
          ? action.actions?.find(({ kind }) => kind === "DigiXrosMaterialZoneExpansion")
          : undefined;
      if (action.kind !== "Replacement" || expansion?.kind !== "DigiXrosMaterialZoneExpansion") {
        continue;
      }
      const { sourceFilter = {} } = action;
      const reachesTrash = expansion.zones.includes("trash");
      return {
        appliesTo: (definition) => isWatchedCard({ filter: sourceFilter, definition }),
        underTamerMax: reachesTrash ? 1 : anyNumberOfCards,
        trashMax: reachesTrash ? 1 : 0,
        requiresSinglePlay: sourceFilter.count === 1,
        yourTurnOnly: trigger === "YourTurn",
      };
    }
  }
  return undefined;
}

function isWatchedCard({ filter, definition }: { filter: Filter; definition: CardDefinition }): boolean {
  const { colors, nameOrTrait } = filter;
  const traits = effectiveStaticTraits(definition);
  const name = definition.nameEn.toLowerCase();
  return (
    Object.keys(filter).every((key) => readFilters.has(key)) &&
    (colors === undefined || colors.some((color) => definition.colors.some((printed) => printed === color))) &&
    (nameOrTrait === undefined ||
      nameOrTrait.some(({ tokens, match }) =>
        tokens.some((token) =>
          match === "trait"
            ? traits.some((trait) => sameTrait(trait, token))
            : match === "name"
              ? name.includes(token.toLowerCase())
              : match === "nameExact" && name === token.toLowerCase(),
        ),
      ))
  );
}
