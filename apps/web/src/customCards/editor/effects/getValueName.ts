import type { CustomScriptPath } from "@aegis/shared/customCards/script/CustomScriptProblem";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { TranslationKey } from "@/i18n/translationTypes";

type Params = { script: CompiledCard; path: CustomScriptPath };

const NAME_KEYS: Partial<Record<string, TranslationKey>> = {
  "Draw.amount": "customCards.editor.valueName.drawAmount",
  "Draw.controller": "customCards.editor.valueName.player",
  "GainMemory.amount": "customCards.editor.valueName.memory",
  "SetMemory.value": "customCards.editor.valueName.memory",
  "ModifyDP.amount": "customCards.editor.valueName.dpChange",
  "ModifySecurityDP.amount": "customCards.editor.valueName.dpChange",
  "modifyDP.amount": "customCards.editor.valueName.dpChange",
  "DeDigivolve.amount": "customCards.editor.valueName.deDigivolve",
  "TrashDigivolution.amount": "customCards.editor.valueName.digivolutionCards",
  "TrashTopDeck.amount": "customCards.editor.valueName.cardCount",
  "SecurityManipulation.amount": "customCards.editor.valueName.securityCards",
  "Recover.amount": "customCards.editor.valueName.securityCards",
  "Replacement.amount": "customCards.editor.valueName.costChange",
  "memoryAtMost.value": "customCards.editor.valueName.memory",
  "memoryAtLeast.value": "customCards.editor.valueName.memory",
  "zoneCount.value": "customCards.editor.valueName.cardCount",
  "handAtMost.value": "customCards.editor.valueName.cardCount",
  "handAtLeast.value": "customCards.editor.valueName.cardCount",
  "securityAtLeast.value": "customCards.editor.valueName.securityCards",
  "securityAtMost.value": "customCards.editor.valueName.securityCards",
  "dp.value": "customCards.editor.valueName.dpLimit",
  "levelComparison.value": "customCards.editor.valueName.level",
  "keyword.amount": "customCards.editor.valueName.keywordNumber",
  "keywords.amount": "customCards.editor.valueName.keywordNumber",
  revealCount: "customCards.editor.valueName.revealCount",
  count: "customCards.editor.valueName.count",
  countMin: "customCards.editor.valueName.count",
  countMax: "customCards.editor.valueName.count",
  dpAtMost: "customCards.editor.valueName.dpLimit",
  level: "customCards.editor.valueName.level",
  levels: "customCards.editor.valueName.level",
  playCostLte: "customCards.editor.valueName.playCostLimit",
  playCostGte: "customCards.editor.valueName.playCostLimit",
  op: "customCards.editor.valueName.comparison",
  trigger: "customCards.editor.valueName.trigger",
  event: "customCards.editor.valueName.trigger",
  frequency: "customCards.editor.valueName.frequency",
  controller: "customCards.editor.valueName.owner",
  controllerDefault: "customCards.editor.valueName.owner",
  seat: "customCards.editor.valueName.player",
  duration: "customCards.editor.valueName.duration",
  kind: "customCards.editor.valueName.kind",
  colors: "customCards.editor.valueName.color",
  tokens: "customCards.editor.valueName.nameOrTrait",
  names: "customCards.editor.valueName.nameOrTrait",
  match: "customCards.editor.valueName.match",
  optional: "customCards.editor.valueName.optional",
  suspended: "customCards.editor.valueName.suspended",
  zone: "customCards.editor.valueName.zone",
  from: "customCards.editor.valueName.zone",
  to: "customCards.editor.valueName.destination",
  rest: "customCards.editor.valueName.destination",
  destination: "customCards.editor.valueName.destination",
  position: "customCards.editor.valueName.position",
  fromTop: "customCards.editor.valueName.position",
  toTop: "customCards.editor.valueName.position",
  restriction: "customCards.editor.valueName.restriction",
  keyword: "customCards.editor.valueName.keyword",
  customKeyword: "customCards.editor.valueName.keyword",
  customKeywords: "customCards.editor.valueName.keyword",
  excludeCustomKeywords: "customCards.editor.valueName.keyword",
  customTokens: "customCards.editor.details.token",
  payCost: "customCards.editor.valueName.payCost",
  superlative: "customCards.editor.valueName.superlative",
  upTo: "customCards.editor.valueName.upTo",
};

function getParentKind({ script, path }: Params): unknown {
  const parent = path.slice(0, -1).reduce<unknown>((value, key) => Object(value)[key], script);
  return Object(parent).kind;
}

export function getValueName({ script, path }: Params): TranslationKey {
  const keys = path.filter((part) => typeof part === "string");
  const key = keys.at(-1) ?? "";
  const names = [`${String(getParentKind({ script, path }))}.${key}`, `${keys.at(-2)}.${key}`, key];
  return names.map((name) => NAME_KEYS[name]).find((name) => name !== undefined) ?? "customCards.editor.value.title";
}
