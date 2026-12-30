import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import type {
  ReadbackAllowedValues,
  ReadbackSegment,
  ReadbackValueSegment,
} from "#shared/customCards/script/CustomScriptReadback";
import { findReadbackTemplate, type ReadbackTemplate } from "#shared/customCards/script/findReadbackTemplate";
import { getOwnEntry } from "#shared/customCards/script/getOwnEntry";
import { getReadbackMessageKey } from "#shared/customCards/script/getReadbackMessageKey";
import { getScriptTextMaxLength } from "#shared/customCards/script/getScriptTextMaxLength";
import { getScriptVariantName } from "#shared/customCards/script/getScriptVariantName";
import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import { customScriptGrammar } from "#shared/customCards/script/customScriptGrammar";
import type { ScriptFamily, ScriptValueShape } from "#shared/customCards/script/ScriptGrammar";
import type { ScriptObject, ScriptValue } from "#shared/customCards/script/ScriptValue";

const ANNOTATION_KEYS: ReadonlySet<string> = new Set([
  "raw",
  "description",
  "effectTextPart",
  "costTextEmphasis",
  "optionalTextEmphasis",
  "printedClause",
  "_innerText",
]);
const ALTERNATIVE_KEYS: ReadonlySet<string> = new Set([
  "colors",
  "from",
  "fromTriggers",
  "kind",
  "kinds",
  "levels",
  "names",
  "namesExact",
  "namesInText",
  "nameOrTrait",
  "options",
  "playCostOneOf",
  "or",
  "orFilters",
  "texts",
  "timings",
  "tokens",
  "traitContains",
  "traits",
  "zone",
]);
const NAMED_DETAIL_KEYS: ReadonlySet<string> = new Set([
  "amount",
  "controller",
  "controllerDefault",
  "costType",
  "count",
  "event",
  "from",
  "kind",
  "op",
  "seat",
  "zone",
]);
const OWNED_ZONES: ReadonlySet<unknown> = new Set(["deck", "hand", "security", "trash"]);
const REQUIREMENT_CARD_FAMILIES: ReadonlySet<string> = new Set([
  "AssemblyMaterial",
  "DigiXrosMaterial",
  "DigivolutionRequirement",
  "DnaDigivolveRequirement.materials",
]);
const QUANTITY_KEYS: ReadonlySet<string> = new Set(["count", "countMax", "countMin", "value"]);
const SUBJECT_FIRST_ACTIONS: ReadonlySet<string> = new Set([
  "Aura",
  "Battle",
  "ConditionalBranch",
  "CostModifier",
  "DelayedEffect",
  "GainCustomKeyword",
  "GainKeyword",
  "GrantCanAttackUnsuspended",
  "GrantImmunity",
  "GrantStatic",
  "ModifyDP",
  "Replacement",
  "Restrict",
  "SubTrigger",
]);
const TARGET_COUNTED_ACTIONS: ReadonlySet<string> = new Set([
  "GainCustomKeyword",
  "GainKeyword",
  "GrantImmunity",
  "GrantStatic",
  "ModifyDP",
]);
const ACTION_WRAPPERS = [
  "scaling",
  "duration",
  "optional",
  "cost",
  "additionalCost",
  "additionalCosts",
  "condition",
] as const;

interface Phrase {
  isPlural?: boolean;
  isCounted?: boolean;
  isOwnedZone?: boolean;
  impliedOwner?: "mine" | "opponent";
}

interface ReadbackNode {
  familyName: string;
  variantName: string;
  family: ScriptFamily;
  keys: Record<string, ScriptValueShape>;
  value: ScriptObject;
  path: CustomScriptPath;
  consumed: Set<string>;
  phrase: Phrase;
}

type FieldParams = { node: ReadbackNode; key: string; phrase?: Phrase };
type ItemParams = FieldParams & { value: ScriptValue; shape: ScriptValueShape; path: CustomScriptPath };
type NodeParams = { familyName: string; value: ScriptObject; path: CustomScriptPath; phrase?: Phrase };

function buildText({
  name,
  params = {},
}: {
  name: string;
  params?: Record<string, ReadbackSegment[]>;
}): ReadbackSegment {
  return { type: "text", key: `customCards.readback.${name}`, params };
}

function joinParts({ parts, joiner }: { parts: ReadbackSegment[][]; joiner: string }): ReadbackSegment[] {
  const filled = parts.filter((part) => part.length > 0);
  if (filled.length === 0) {
    return [];
  }
  return filled.reduceRight((right, left, index) => {
    const isInnerListPart = index < filled.length - 2 && (joiner === "and" || joiner === "or");
    return [buildText({ name: `join.${isInnerListPart ? "comma" : joiner}`, params: { left, right } })];
  });
}

function openNode({ familyName, value, path, phrase = {} }: NodeParams): ReadbackNode {
  const family = getOwnEntry(customScriptGrammar.families, familyName);
  const variantName = family === undefined ? "" : getScriptVariantName({ family, value });
  const variant = family === undefined ? undefined : getOwnEntry(family.variants, variantName);
  if (family === undefined || variant === undefined) {
    throw new Error(`The script part at ${path.join(".")} was not validated`);
  }
  return { familyName, variantName, family, keys: variant.keys, value, path, consumed: new Set(), phrase };
}

function getSwitchableKinds({
  family,
  value,
  key,
}: {
  family: ScriptFamily;
  value: ScriptObject;
  key: string;
}): string[] | undefined {
  const names = Object.keys(family.variants);
  if (key === family.discriminator) {
    return [...new Set(names.map((name) => name.split("/")[0] ?? name))];
  }
  const kind = family.discriminator === undefined ? undefined : value[family.discriminator];
  if (typeof kind !== "string" || family.refinements?.[kind] !== key) {
    return undefined;
  }
  return names
    .filter((name) => name.startsWith(`${kind}/`))
    .map((name) => name.slice(kind.length + 1))
    .filter((name) => name !== "object" && name !== "undefined");
}

function getAllowedValues({
  node,
  key,
  shape,
}: {
  node: ReadbackNode;
  key: string;
  shape: ScriptValueShape;
}): ReadbackAllowedValues {
  const values = getSwitchableKinds({ family: node.family, value: node.value, key }) ?? shape.values;
  return {
    ...(shape.number !== undefined && { number: shape.number }),
    ...(values !== undefined && { values }),
    ...(shape.booleans !== undefined && { booleans: shape.booleans }),
    ...(shape.text !== undefined && { text: { kind: shape.text, maxLength: getScriptTextMaxLength(shape.text) } }),
  };
}

function findLabelKey({ node, key, value, phrase = {} }: FieldParams & { value: ScriptValue }): string | undefined {
  const kind = node.variantName.split("/")[0] ?? "";
  const isOwnedZone = phrase.isOwnedZone || (kind === "zoneCount" && key === "zone");
  const scopes = isOwnedZone ? ["ownedZone"] : [`${node.familyName}.${kind}.${key}`, `${node.familyName}.${key}`, key];
  const plurality = phrase.isPlural ? "Other" : "One";
  for (const scope of scopes) {
    const name = `value.${scope}.${String(value)}`;
    const labelKey = getReadbackMessageKey(name) ?? getReadbackMessageKey(`${name}${plurality}`);
    if (labelKey !== undefined) {
      return labelKey;
    }
  }
  return undefined;
}

function readPrimitive({
  node,
  key,
  value,
  shape,
  path,
  phrase,
}: ItemParams & { value: string | number | boolean | null }): ReadbackSegment[] {
  const labelKey = findLabelKey({ node, key, value, phrase });
  const segment: ReadbackValueSegment = {
    type: "value",
    path,
    value,
    allowed: getAllowedValues({ node, key, shape }),
    ...(labelKey !== undefined && { labelKey }),
  };
  if (typeof value === "string" && (shape.text === "name" || shape.text === "cardId" || shape.text === "customToken")) {
    return [buildText({ name: "generic.name", params: { value: [segment] } })];
  }
  if (shape.text === "customKeyword") {
    return [buildText({ name: "KeywordRef", params: { keyword: [segment] } })];
  }
  return shape.text === "prose" ? [buildText({ name: "generic.quote", params: { value: [segment] } })] : [segment];
}

function getJoiner({ node, key, shape }: ItemParams): string {
  if (shape.array?.items.family === "Action") {
    return "then";
  }
  if (key === "conditions") {
    return node.variantName === "allOf" ? "and" : "or";
  }
  return ALTERNATIVE_KEYS.has(key) ? "or" : "and";
}

function readItem(params: ItemParams): ReadbackSegment[] {
  const { value, shape, path } = params;
  if (Array.isArray(value)) {
    const items = shape.array?.items ?? {};
    const parts = value.map((item, index) =>
      readItem({ ...params, value: item, shape: items, path: [...path, index] }),
    );
    return parts.length === 0
      ? [buildText({ name: "generic.empty" })]
      : joinParts({ parts, joiner: getJoiner(params) });
  }
  if (isScriptObject(value)) {
    return readScriptNode({ familyName: shape.family ?? "", value, path, phrase: params.phrase });
  }
  return readPrimitive({ ...params, value });
}

function readField({ node, key, phrase }: FieldParams): ReadbackSegment[] {
  const value = getOwnEntry(node.value, key);
  const shape = getOwnEntry(node.keys, key);
  node.consumed.add(key);
  if (value === undefined || shape === undefined) {
    return [];
  }
  return readItem({ node, key, phrase, value, shape, path: [...node.path, key] });
}

function listDetailNames({ node: { familyName }, key }: FieldParams): string[] {
  return [
    `${familyName}.${key}`,
    ...(REQUIREMENT_CARD_FAMILIES.has(familyName) ? [`Requirement.${key}`] : []),
    `field.${key}`,
  ];
}

function readDetail({ node, key }: FieldParams): ReadbackSegment[] {
  const value = getOwnEntry(node.value, key) ?? null;
  const segments = readField({ node, key });
  const name = listDetailNames({ node, key }).find((entry) => getReadbackMessageKey(entry) !== undefined);
  if (typeof value !== "boolean" && name !== undefined) {
    return [buildText({ name, params: { value: segments } })];
  }
  const isSelfExplanatory =
    typeof value === "boolean" ||
    (!Array.isArray(value) && !NAMED_DETAIL_KEYS.has(key) && findLabelKey({ node, key, value }) !== undefined);
  return isSelfExplanatory
    ? segments
    : [buildText({ name: "generic.field", params: { name: [{ type: "name", name: key }], value: segments } })];
}

function isRepeatedZone({ node, key }: FieldParams): boolean {
  const { target, from } = node.value;
  const zone = isScriptObject(target) && isScriptObject(target.filter) ? target.filter.zone : undefined;
  const places = Array.isArray(from) ? from : [from];
  return key === "from" && OWNED_ZONES.has(zone) && places.length === 1 && places[0] === zone;
}

function readRemainingDetails(node: ReadbackNode): ReadbackSegment[][] {
  return Object.keys(node.value)
    .filter((key) => !node.consumed.has(key) && !ANNOTATION_KEYS.has(key) && !isRepeatedZone({ node, key }))
    .map((key) => readDetail({ node, key }));
}

function hasPluralTarget({ target }: ScriptObject): boolean {
  return isScriptObject(target) && target.isSelf !== true && target.count !== undefined && target.count !== 1;
}

function isPluralNode({ node, placeholders }: { node: ReadbackNode; placeholders: readonly string[] }): boolean {
  if (node.familyName === "AuraAction.effect") {
    return node.phrase.isPlural === true;
  }
  if (TARGET_COUNTED_ACTIONS.has(node.variantName.split("/")[0] ?? "")) {
    return hasPluralTarget(node.value);
  }
  const quantity = placeholders
    .map((key) => node.value[key])
    .find((value) => typeof value === "number" || value === "all");
  return quantity !== 1;
}

function getTemplateMessageName({ node, key, placeholders }: ReadbackTemplate & { node: ReadbackNode }): string {
  const amount = placeholders.map((placeholder) => node.value[placeholder]).find((value) => typeof value === "number");
  const sign = amount !== undefined && amount < 0 ? "Negative" : "Positive";
  const plurality = isPluralNode({ node, placeholders }) ? "Other" : "One";
  return (
    [`${key}${sign}${plurality}`, `${key}${sign}`, `${key}${plurality}`].find(
      (name) => getReadbackMessageKey(name) !== undefined,
    ) ?? key
  );
}

function getImpliedOwner({
  node,
  placeholder,
  placeholders,
}: {
  node: ReadbackNode;
  placeholder: string;
  placeholders: readonly string[];
}): Phrase["impliedOwner"] {
  const { familyName, variantName } = node;
  if (familyName === "Condition") {
    return variantName.startsWith("opponent") ? "opponent" : "mine";
  }
  const isFromOwnCards = placeholders.includes("from") && variantName !== "Digivolve";
  const isImplied = familyName === "RevealAddAction.add" || placeholder === "into" || isFromOwnCards;
  return isImplied ? "mine" : undefined;
}

function readSubjectEvent(node: ReadbackNode): ReadbackSegment[] | undefined {
  const { event, sourceFilter } = node.value;
  const labelName = `value.subjectEvent.${String(event)}`;
  if (node.familyName !== "Action" || !isScriptObject(sourceFilter) || !getReadbackMessageKey(labelName)) {
    return undefined;
  }
  const { controller = sourceFilter.controllerDefault, isSelfRef, zone } = sourceFilter;
  const isOwned = !isSelfRef && !OWNED_ZONES.has(zone) && (controller === "mine" || controller === "opponent");
  const subject = readField({ node, key: "sourceFilter", phrase: { isCounted: isOwned } });
  const [verb] = readField({ node, key: "event" });
  return verb?.type === "value"
    ? [
        buildText({
          name: isOwned ? "subjectEvent.owned" : "subjectEvent",
          params: { subject, event: [{ ...verb, labelKey: getReadbackMessageKey(labelName) }] },
        }),
      ]
    : undefined;
}

function readTemplate(node: ReadbackNode): ReadbackSegment[] {
  const subjectEvent = readSubjectEvent(node);
  const { sourceFilter: _subject, ...valueWithoutSubject } = node.value;
  const template = findReadbackTemplate(subjectEvent ? { ...node, value: valueWithoutSubject } : node);
  const { discriminator } = node.family;
  if (discriminator !== undefined) {
    node.consumed.add(discriminator);
  }
  if (template === undefined) {
    if (discriminator === undefined || node.value[discriminator] === undefined) {
      return [];
    }
    const plainName = `actionName.${node.variantName.split("/")[0]}`;
    return node.familyName === "Action" && getReadbackMessageKey(plainName) !== undefined
      ? [buildText({ name: plainName })]
      : [buildText({ name: "generic.action", params: { kind: [{ type: "name", name: node.variantName }] } })];
  }
  const { key, placeholders } = template;
  const refinement = node.family.refinements?.[node.variantName.split("/")[0] ?? ""];
  if (refinement !== undefined && typeof node.value[refinement] === "string") {
    node.consumed.add(refinement);
  }
  const isNone = node.variantName.endsWith("HasNone") || node.variantName.endsWith("HaveNone");
  const quantityKey = placeholders.find((placeholder) => typeof node.value[placeholder] === "number");
  const isPlural =
    isNone || hasPluralTarget(node.value) || (quantityKey !== undefined && node.value[quantityKey] !== 1);
  const isCounted = isNone || placeholders.some((placeholder) => QUANTITY_KEYS.has(placeholder));
  const params = Object.fromEntries(
    placeholders.map((placeholder) => {
      if (placeholder === "event" && subjectEvent) {
        return [placeholder, subjectEvent];
      }
      const impliedOwner = getImpliedOwner({ node, placeholder, placeholders });
      return [placeholder, readField({ node, key: placeholder, phrase: { isPlural, isCounted, impliedOwner } })];
    }),
  );
  return [buildText({ name: getTemplateMessageName({ node, key, placeholders }), params })];
}

function withDetails({ node, sentence }: { node: ReadbackNode; sentence: ReadbackSegment[] }): ReadbackSegment[] {
  const details = joinParts({ parts: readRemainingDetails(node), joiner: "semicolon" });
  if (details.length === 0) {
    return sentence.length === 0 ? [buildText({ name: "generic.empty" })] : sentence;
  }
  return sentence.length === 0 ? details : [buildText({ name: "wrap.details", params: { sentence, details } })];
}

function readFilterNoun({ node, isPlural }: { node: ReadbackNode; isPlural: boolean }): ReadbackSegment[] {
  if (node.value.isSelfRef === true) {
    return readField({ node, key: "isSelfRef" });
  }
  return node.value.kind === undefined
    ? [buildText({ name: `Filter.any${isPlural ? "Other" : "One"}` })]
    : readField({ node, key: "kind", phrase: { isPlural } });
}

function getArticle({ suspended, unsuspended, colors, kind }: ScriptObject): "a" | "an" {
  const [firstKind] = Array.isArray(kind) ? kind : [];
  const startsWithNoun = suspended === undefined && unsuspended === undefined && colors === undefined;
  return suspended === false || (startsWithNoun && firstKind === "Option") ? "an" : "a";
}

function readFilter(node: ReadbackNode): ReadbackSegment[] {
  const { value, phrase } = node;
  const { isPlural = false, isCounted = false, impliedOwner } = phrase;
  const ownerKey = value.controller === undefined ? "controllerDefault" : "controller";
  const owner = value[ownerKey];
  const ownerField = readField({ node, key: ownerKey });
  const isThisCard = value.isSelfRef === true;
  const hasOwner = !isThisCard && (owner === "mine" || owner === "opponent");
  const isInOwnedZone = hasOwner && OWNED_ZONES.has(value.zone);
  const isOwnerFirst = hasOwner && !isInOwnedZone && owner !== impliedOwner;
  const state = readField({ node, key: "suspended" });
  const colors = readField({ node, key: "colors" });
  const noun = readFilterNoun({ node, isPlural: isPlural || (isCounted && isOwnerFirst) });
  const zone = isInOwnedZone ? readField({ node, key: "zone", phrase: { isOwnedZone: true } }) : [];
  const place = isInOwnedZone ? [buildText({ name: "Filter.ownedZone", params: { owner: ownerField, zone } })] : [];
  const qualifiers = joinParts({ parts: readRemainingDetails(node), joiner: "space" });
  if (isOwnerFirst) {
    const name = isCounted ? "Filter.ofOwner" : "Filter.ownerFirst";
    return [buildText({ name, params: { owner: ownerField, state, colors, noun, qualifiers } })];
  }
  const needsArticle = !isThisCard && !isCounted && !isPlural && value.isSelfRef === undefined;
  const ownerLast = hasOwner || isThisCard ? place : ownerField;
  return [
    buildText({
      name: needsArticle ? `Filter.${getArticle(value)}` : "Filter",
      params: { state, colors, noun, owner: ownerLast, qualifiers },
    }),
  ];
}

function readRequirementCard(node: ReadbackNode): ReadbackSegment {
  const { count } = node.value;
  const isPlural = typeof count === "number" && count > 1;
  const quantity = readField({ node, key: "count" });
  const level = node.value.level === undefined ? [] : readDetail({ node, key: "level" });
  const colors = joinParts({
    parts: ["colors", "color", "baseColors"].map((key) => readField({ node, key })),
    joiner: "space",
  });
  const cardNoun = [buildText({ name: `Requirement.anyCard${isPlural ? "Other" : "One"}` })];
  const kinds = readField({ node, key: "kinds", phrase: { isPlural: false } });
  const baseKind = readField({ node, key: "baseIsTamer" });
  const noun = baseKind.length > 0 ? baseKind : joinParts({ parts: [kinds, cardNoun], joiner: "space" });
  const qualifiers = Object.keys(node.value)
    .filter((key) => !node.consumed.has(key))
    .filter((key) =>
      [
        `${node.familyName}.${key}`,
        `Requirement.${key}`,
        `value.${node.familyName}.${key}.${String(node.value[key])}`,
        `value.${key}.${String(node.value[key])}`,
      ].some((name) => getReadbackMessageKey(name) !== undefined),
    )
    .map((key) => readDetail({ node, key }));
  return buildText({
    name: isPlural ? "Requirement.cards" : "Requirement.card",
    params: {
      ...(isPlural && { count: quantity }),
      level,
      colors,
      noun,
      qualifiers: joinParts({ parts: qualifiers, joiner: "space" }),
    },
  });
}

function readDigivolutionRequirement(node: ReadbackNode): ReadbackSegment[] {
  const cost = readField({ node, key: "cost" });
  const isAlternate = readField({ node, key: "isAlternate" });
  const card = [readRequirementCard(node)];
  return withDetails({
    node,
    sentence: [buildText({ name: "DigivolutionRequirement", params: { card, cost, isAlternate } })],
  });
}

function readTarget(node: ReadbackNode): ReadbackSegment[] {
  const { value } = node;
  const pointer = ["isSelf", "sameTarget", "sourceRef"].find((key) => value[key] !== undefined && value[key] !== false);
  if (pointer !== undefined) {
    const sentence = readField({ node, key: pointer });
    const filterKeys = isScriptObject(value.filter) ? Object.keys(value.filter) : [];
    if (filterKeys.every((key) => key === "isSelfRef")) {
      node.consumed.add("filter");
    }
    if (value.count === 1) {
      node.consumed.add("count");
    }
    return withDetails({ node, sentence });
  }
  if (value.count === 1 && isScriptObject(value.filter) && value.filter.isSelfRef === true) {
    node.consumed.add("count");
    return withDetails({ node, sentence: readField({ node, key: "filter" }) });
  }
  const phrase = {
    ...node.phrase,
    isPlural: value.count !== undefined && value.count !== 1,
    isCounted: value.count !== undefined,
  };
  const template = findReadbackTemplate(node);
  const placeholders = template?.placeholders ?? ["count", "filter"];
  const params = Object.fromEntries(placeholders.map((key) => [key, readField({ node, key, phrase })]));
  return withDetails({ node, sentence: [buildText({ name: template?.key ?? "Target", params })] });
}

type WrapperParams = { key: (typeof ACTION_WRAPPERS)[number]; value?: ScriptValue; isSubjectFirst: boolean };

function getWrapperName({ key, value, isSubjectFirst }: WrapperParams): string {
  if (key === "cost" && typeof value === "number") {
    return "wrap.memoryCost";
  }
  return key === "optional" && isSubjectFirst ? "wrap.optionalClause" : `wrap.${key}`;
}

function wrapAction({ node, sentence }: { node: ReadbackNode; sentence: ReadbackSegment[] }): ReadbackSegment[] {
  const isSubjectFirst =
    SUBJECT_FIRST_ACTIONS.has(node.variantName.split("/")[0] ?? "") || node.value.controller === "opponent";
  return ACTION_WRAPPERS.filter((key) => node.value[key] !== undefined && !node.consumed.has(key)).reduce(
    (wrapped, key) => [
      buildText({
        name: getWrapperName({ key, value: node.value[key], isSubjectFirst }),
        params: { sentence: wrapped, value: readField({ node, key }) },
      }),
    ],
    sentence,
  );
}

function readAction(node: ReadbackNode): ReadbackSegment[] {
  const sentence = readTemplate(node);
  const wrapperKeys = ACTION_WRAPPERS.filter((key) => !node.consumed.has(key));
  wrapperKeys.forEach((key) => node.consumed.add(key));
  const detailed = withDetails({ node, sentence });
  wrapperKeys.forEach((key) => node.consumed.delete(key));
  return wrapAction({ node, sentence: detailed });
}

function readScriptNode(params: NodeParams): ReadbackSegment[] {
  const node = openNode(params);
  switch (params.familyName) {
    case "Action":
      return readAction(node);
    case "Filter":
      return readFilter(node);
    case "DigivolutionRequirement":
      return readDigivolutionRequirement(node);
    case "AssemblyMaterial":
    case "DigiXrosMaterial":
    case "DnaDigivolveRequirement.materials":
      return withDetails({ node, sentence: [readRequirementCard(node)] });
    case "Target":
    case "Target+includeRef":
      return readTarget(node);
    default:
      return withDetails({ node, sentence: readTemplate(node) });
  }
}

export function createReadbackReader(params: NodeParams) {
  const node = openNode(params);
  return {
    readNode: () => readScriptNode(params),
    readKey: (key: string) => readField({ node, key }),
    readRemaining: () =>
      Object.keys(node.value)
        .filter((key) => !node.consumed.has(key) && !ANNOTATION_KEYS.has(key))
        .map((key) => ({ path: [...node.path, key], segments: readDetail({ node, key }) })),
  };
}
