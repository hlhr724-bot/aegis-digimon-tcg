import type { CustomScriptPath } from "#shared/customCards/script/CustomScriptProblem";
import type {
  ReadbackAllowedValues,
  ReadbackSegment,
  ReadbackValueSegment,
} from "#shared/customCards/script/CustomScriptReadback";
import { findReadbackTemplate } from "#shared/customCards/script/findReadbackTemplate";
import { getOwnEntry } from "#shared/customCards/script/getOwnEntry";
import { getReadbackMessageKey } from "#shared/customCards/script/getReadbackMessageKey";
import { getScriptTextMaxLength } from "#shared/customCards/script/getScriptTextMaxLength";
import { getScriptVariantName } from "#shared/customCards/script/getScriptVariantName";
import { isScriptObject } from "#shared/customCards/script/isScriptObject";
import { officialScriptGrammar } from "#shared/customCards/script/officialScriptGrammar";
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
  "nameOrTrait",
  "options",
  "or",
  "orFilters",
  "timings",
  "tokens",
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
const ACTION_WRAPPERS = [
  "scaling",
  "duration",
  "optional",
  "cost",
  "additionalCost",
  "additionalCosts",
  "condition",
] as const;

interface ReadbackNode {
  familyName: string;
  variantName: string;
  family: ScriptFamily;
  keys: Record<string, ScriptValueShape>;
  value: ScriptObject;
  path: CustomScriptPath;
  consumed: Set<string>;
}

type FieldParams = { node: ReadbackNode; key: string; isPlural?: boolean };
type ItemParams = FieldParams & { value: ScriptValue; shape: ScriptValueShape; path: CustomScriptPath };
type NodeParams = { familyName: string; value: ScriptObject; path: CustomScriptPath };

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

function openNode({ familyName, value, path }: NodeParams): ReadbackNode {
  const family = getOwnEntry(officialScriptGrammar.families, familyName);
  const variantName = family === undefined ? "" : getScriptVariantName({ family, value });
  const variant = family === undefined ? undefined : getOwnEntry(family.variants, variantName);
  if (family === undefined || variant === undefined) {
    throw new Error(`The script part at ${path.join(".")} was not validated`);
  }
  return { familyName, variantName, family, keys: variant.keys, value, path, consumed: new Set() };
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

function findLabelKey({
  node,
  key,
  value,
  isPlural = false,
}: FieldParams & { value: ScriptValue }): string | undefined {
  const kind = node.variantName.split("/")[0] ?? "";
  const scopes = [`${node.familyName}.${kind}.${key}`, `${node.familyName}.${key}`, key];
  const plurality = isPlural ? "Other" : "One";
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
  isPlural,
}: ItemParams & { value: string | number | boolean | null }): ReadbackSegment[] {
  const labelKey = findLabelKey({ node, key, value, isPlural });
  const segment: ReadbackValueSegment = {
    type: "value",
    path,
    value,
    allowed: getAllowedValues({ node, key, shape }),
    ...(labelKey !== undefined && { labelKey }),
  };
  if (typeof value === "string" && (shape.text === "name" || shape.text === "cardId")) {
    return [buildText({ name: "generic.name", params: { value: [segment] } })];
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
    return readScriptNode({ familyName: shape.family ?? "", value, path, isPlural: params.isPlural });
  }
  return readPrimitive({ ...params, value });
}

function readField({ node, key, isPlural }: FieldParams): ReadbackSegment[] {
  const value = getOwnEntry(node.value, key);
  const shape = getOwnEntry(node.keys, key);
  node.consumed.add(key);
  if (value === undefined || shape === undefined) {
    return [];
  }
  return readItem({ node, key, isPlural, value, shape, path: [...node.path, key] });
}

function readDetail({ node, key }: FieldParams): ReadbackSegment[] {
  const value = getOwnEntry(node.value, key) ?? null;
  const segments = readField({ node, key });
  const name = [`${node.familyName}.${key}`, `field.${key}`].find(
    (entry) => getReadbackMessageKey(entry) !== undefined,
  );
  if (typeof value !== "boolean" && name !== undefined) {
    return [buildText({ name, params: { value: segments } })];
  }
  const isSelfExplanatory =
    !Array.isArray(value) && !NAMED_DETAIL_KEYS.has(key) && findLabelKey({ node, key, value }) !== undefined;
  return isSelfExplanatory
    ? segments
    : [buildText({ name: "generic.field", params: { name: [{ type: "name", name: key }], value: segments } })];
}

function readRemainingDetails(node: ReadbackNode): ReadbackSegment[][] {
  return Object.keys(node.value)
    .filter((key) => !node.consumed.has(key) && !ANNOTATION_KEYS.has(key))
    .map((key) => readDetail({ node, key }));
}

function getPluralSuffix({ node, placeholders }: { node: ReadbackNode; placeholders: readonly string[] }): string {
  const quantity = placeholders
    .map((key) => node.value[key])
    .find((value) => typeof value === "number" || value === "all");
  if (typeof quantity === "number" && quantity < 0) {
    return "Negative";
  }
  return quantity === 1 ? "One" : "Other";
}

function readTemplate(node: ReadbackNode): ReadbackSegment[] {
  const template = findReadbackTemplate(node);
  const { discriminator } = node.family;
  if (discriminator !== undefined) {
    node.consumed.add(discriminator);
  }
  if (template === undefined) {
    return discriminator === undefined || node.value[discriminator] === undefined
      ? []
      : [buildText({ name: "generic.action", params: { kind: [{ type: "name", name: node.variantName }] } })];
  }
  const { key, placeholders } = template;
  const refinement = node.family.refinements?.[node.variantName.split("/")[0] ?? ""];
  if (refinement !== undefined && typeof node.value[refinement] === "string") {
    node.consumed.add(refinement);
  }
  const quantityKey = placeholders.find((placeholder) => typeof node.value[placeholder] === "number");
  const isPlural = quantityKey !== undefined && node.value[quantityKey] !== 1;
  const params = Object.fromEntries(
    placeholders.map((placeholder) => [placeholder, readField({ node, key: placeholder, isPlural })]),
  );
  const suffixed = `${key}${getPluralSuffix({ node, placeholders })}`;
  return [buildText({ name: getReadbackMessageKey(suffixed) === undefined ? key : suffixed, params })];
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
    : readField({ node, key: "kind", isPlural });
}

function readFilter({ node, isPlural }: { node: ReadbackNode; isPlural: boolean }): ReadbackSegment[] {
  const ownerKey = node.value.controller === undefined ? "controllerDefault" : "controller";
  const ownerField = readField({ node, key: ownerKey });
  const owner = node.value.isSelfRef === true ? [] : ownerField;
  const state = readField({ node, key: "suspended" });
  const colors = readField({ node, key: "colors" });
  const noun = readFilterNoun({ node, isPlural });
  const qualifiers = joinParts({ parts: readRemainingDetails(node), joiner: "space" });
  return [buildText({ name: "Filter", params: { owner, state, colors, noun, qualifiers } })];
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
  const isPlural = value.count !== 1;
  const template = findReadbackTemplate(node);
  const placeholders = template?.placeholders ?? ["count", "filter"];
  const params = Object.fromEntries(placeholders.map((key) => [key, readField({ node, key, isPlural })]));
  return withDetails({ node, sentence: [buildText({ name: template?.key ?? "Target", params })] });
}

function wrapAction({ node, sentence }: { node: ReadbackNode; sentence: ReadbackSegment[] }): ReadbackSegment[] {
  return ACTION_WRAPPERS.filter((key) => node.value[key] !== undefined && !node.consumed.has(key)).reduce(
    (wrapped, key) => [
      buildText({ name: `wrap.${key}`, params: { sentence: wrapped, value: readField({ node, key }) } }),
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

function readScriptNode({ isPlural = false, ...params }: NodeParams & { isPlural?: boolean }): ReadbackSegment[] {
  const node = openNode(params);
  switch (params.familyName) {
    case "Action":
      return readAction(node);
    case "Filter":
      return readFilter({ node, isPlural });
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
