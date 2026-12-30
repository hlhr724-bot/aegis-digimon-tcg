import { isScriptObject } from "@aegis/shared/customCards/script/isScriptObject";
import type { ScriptPlace } from "@aegis/shared/customCards/script/listScriptPlaces";
import { customScriptGrammar } from "@aegis/shared/customCards/script/customScriptGrammar";
import type { ScriptValue } from "@aegis/shared/customCards/script/ScriptValue";
import type { PartChange } from "@/customCards/editor/effects/PartChange";
import { zonePlaces } from "@/customCards/editor/effects/zonePlaces";
import type { TranslationKey } from "@/i18n/translationTypes";

type Params = { place: ScriptPlace; keywordName?: string };
type Facet = { value: string; labelKey: TranslationKey; changes: Readonly<Record<string, unknown>> };

const OWNERS: readonly Facet[] = [
  { value: "mine", labelKey: "customCards.editor.part.ownerMine", changes: { controller: "mine" } },
  { value: "opponent", labelKey: "customCards.editor.part.ownerOpponent", changes: { controller: "opponent" } },
];
const KINDS = [
  { kind: "Digimon", labelKey: "customCards.editor.part.kindDigimon" },
  { kind: "Tamer", labelKey: "customCards.editor.part.kindTamer" },
  { kind: "Option", labelKey: "customCards.editor.part.kindOption" },
] as const;
const LEVELS: readonly Facet[] = [
  {
    value: "levelAtMost",
    labelKey: "customCards.editor.part.levelAtMost",
    changes: { levelComparison: { op: "lte", value: 4 } },
  },
  {
    value: "levelAtLeast",
    labelKey: "customCards.editor.part.levelAtLeast",
    changes: { levelComparison: { op: "gte", value: 5 } },
  },
];
const PLAY_COST_AT_MOST: Facet = {
  value: "playCostAtMost",
  labelKey: "customCards.editor.part.playCostAtMost",
  changes: { playCostLte: 4 },
};
const PLAY_COST_AT_LEAST: Facet = {
  value: "playCostAtLeast",
  labelKey: "customCards.editor.part.playCostAtLeast",
  changes: { playCostGte: 4 },
};
const DP: Facet = {
  value: "dpAtMost",
  labelKey: "customCards.editor.part.dpAtMost",
  changes: { dp: { op: "lte", value: 4000 } },
};
const OTHER: Facet = { value: "other", labelKey: "customCards.editor.part.other", changes: { excludeSelf: true } };
const WORDS = [
  { match: "trait", token: "X Antibody", labelKey: "customCards.editor.part.trait" },
  { match: "name", token: "Greymon", labelKey: "customCards.editor.part.nameContains" },
  { match: "nameExact", token: "Omnimon", labelKey: "customCards.editor.part.nameExact" },
  { match: "text", token: "Gammamon", labelKey: "customCards.editor.part.textContains" },
] as const;
const COUNTED_CONDITIONS: ReadonlySet<unknown> = new Set(["youHave", "opponentHas"]);
const OFFICIAL_COLORS = customScriptGrammar.families.Filter?.variants[""]?.keys.colors?.array?.items.values ?? [];

function toList(value: ScriptValue | undefined): ScriptValue[] {
  return Array.isArray(value) ? value : [];
}

function listZones({ parent, owner, node }: ScriptPlace): Facet[] {
  const hasSource = [parent, owner].some(
    (outer) => outer?.value.from !== undefined || outer?.value.source !== undefined,
  );
  if (owner === undefined || hasSource || node.value.zone !== undefined) {
    return [];
  }
  const position = `${String(owner.value.kind)}.${node.path[owner.path.length]}`;
  return zonePlaces
    .filter(({ places }) => places.includes(position))
    .map(({ zone, labelKey }) => ({ value: `zone.${zone}`, labelKey, changes: { zone } }));
}

function listFilterFacets({ place, keywordName }: Params): Facet[] {
  const { value: filter } = place.node;
  const lacks = (...keys: string[]) => keys.every((key) => filter[key] === undefined);
  const isCondition = place.parent?.familyName === "Condition";
  const kinds = toList(filter.kind);
  const colors = toList(filter.colors);
  const words = toList(filter.nameOrTrait);
  const newColor = ["Red", ...OFFICIAL_COLORS].find((color) => !colors.includes(color));
  const hasWords = (match: string, token: string) =>
    words.some((entry) => isScriptObject(entry) && entry.match === match && toList(entry.tokens).includes(token));
  return [
    ...(lacks("controller", "controllerDefault") && !isCondition ? OWNERS : []),
    ...KINDS.filter(({ kind }) => !kinds.includes(kind)).map(({ kind, labelKey }) => ({
      value: `kind.${kind}`,
      labelKey,
      changes: { kind: [...kinds, kind] },
    })),
    ...(lacks("level", "levels", "levelComparison", "levelLte", "levelEq") ? LEVELS : []),
    ...(lacks("playCost", "playCostOneOf", "playCostLte") ? [PLAY_COST_AT_MOST] : []),
    ...(lacks("playCost", "playCostOneOf", "playCostGte") ? [PLAY_COST_AT_LEAST] : []),
    ...(lacks("dp", "dpAtMost") ? [DP] : []),
    ...WORDS.filter(({ match, token }) => !hasWords(match, token)).map(({ match, token, labelKey }) => ({
      value: `words.${match}`,
      labelKey,
      changes: { nameOrTrait: [...words, { tokens: [token], match }] },
    })),
    ...(newColor === undefined
      ? []
      : [
          {
            value: "color",
            labelKey: "customCards.editor.part.color" as const,
            changes: { colors: [...colors, newColor] },
          },
        ]),
    ...(keywordName !== undefined && lacks("customKeywords")
      ? [
          {
            value: "customKeyword",
            labelKey: "customCards.editor.part.keyword" as const,
            changes: { customKeywords: [keywordName] },
          },
        ]
      : []),
    ...listZones(place),
    ...(lacks("excludeSelf") && filter.controller !== "opponent" && filter.controllerDefault !== "opponent"
      ? [OTHER]
      : []),
  ];
}

function listCountChanges({ parent }: ScriptPlace): PartChange[] {
  if (parent === undefined) {
    return [];
  }
  const { path, value, familyName } = parent;
  if (familyName.startsWith("Target") && typeof value.count === "number" && value.upTo !== true) {
    return [
      {
        value: "upTo",
        labelKey: "customCards.editor.part.upTo",
        path,
        changes: { upTo: true, count: Math.max(2, value.count) },
      },
    ];
  }
  const isUncounted = ["count", "countMin", "countMax"].every((key) => value[key] === undefined);
  return COUNTED_CONDITIONS.has(value.kind) && isUncounted
    ? [{ value: "count", labelKey: "customCards.editor.part.countAtLeast", path, changes: { count: 2 } }]
    : [];
}

export function listCardsChanges({ place, keywordName }: Params): PartChange[] {
  return [
    ...listCountChanges(place),
    ...listFilterFacets({ place, keywordName }).map((facet) => ({ ...facet, path: place.node.path })),
  ];
}
