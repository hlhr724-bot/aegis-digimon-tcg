import { REFERENCE_ROLES } from "./referenceRoles.mjs";

const BOOKKEEPING_KEYS = new Set(["cardId", "coverage", "residual"]);
const FAMILY_DISCRIMINATORS = { KeywordRef: "keyword", GrantedKeywordRef: "keyword" };
const ACTION_REFINEMENTS = {
  GrantStatic: "grant",
  ReactivateEffect: "fromTrigger",
  Replacement: "event",
  SecurityManipulation: "op",
  SubTrigger: "event",
};
const OPEN_GRANTS = new Set(["name", "trait", "addName"]);

const PROSE_KEYS = new Set([
  "raw",
  "description",
  "effectTextPart",
  "costTextEmphasis",
  "optionalTextEmphasis",
  "printedClause",
  "_innerText",
  "effectText",
  "labels",
  "desc",
]);
const NAME_KEYS = new Set([
  "names",
  "namesExact",
  "namesInText",
  "traits",
  "trait",
  "traitContains",
  "traitSubstrings",
  "excludeTraits",
  "traitFilter",
  "traitOrName",
  "notTrait",
  "texts",
  "text",
  "name",
  "nameContains",
  "textContains",
  "effectTextContains",
  "excludeNames",
  "excludeCardsNamed",
  "requiredNamesExact",
  "requiredNamesExactUpTo",
  "returnTamerNamesExact",
  "whenLinkingTrait",
  "minTraitStackTraits",
  "minNameStackNames",
  "intoNames",
  "digiXrosSourceMaterialName",
  "originalName",
]);
const CARD_ID_KEYS = new Set(["cardId", "excludeCardIds", "sourceCardId"]);
const ROLE_BY_KEY = new Map(Object.entries(REFERENCE_ROLES).flatMap(([role, keys]) => keys.map((key) => [key, role])));
const CLOSED_POSITIONS = new Set(["TokenSpec.name"]);

const COLORS = ["Black", "Blue", "Green", "Purple", "Red", "White", "Yellow"];

const ABSOLUTE_COUNT_LIMIT = 99;
const ABSOLUTE_POWER_LIMIT = 99000;
const ABSOLUTE_ARRAY_LIMIT = 20;

const sortRecord = (entries) => Object.fromEntries([...entries].sort(([left], [right]) => (left < right ? -1 : 1)));

function getHeadroom(value) {
  if (value >= 1000) {
    return Math.max(value, Math.min(ABSOLUTE_POWER_LIMIT, Math.ceil((value * 1.5) / 1000) * 1000));
  }
  return Math.max(value, Math.min(ABSOLUTE_COUNT_LIMIT, Math.max(value + 2, Math.ceil(value * 1.5))));
}

function getHighestNumber(max) {
  if (max < 0) {
    return -1;
  }
  return max === 0 ? 0 : getHeadroom(max);
}

function getNumberRange({ min, max }) {
  return { min: min < 0 ? -getHeadroom(-min) : Math.min(min, 1), max: getHighestNumber(max) };
}

function getAllowedValues({ strings, isLiteral }) {
  const values = [...strings].sort();
  return isLiteral && values.every((value) => COLORS.includes(value)) ? COLORS : values;
}

function createShape() {
  return { strings: new Set(), booleans: new Set(), families: new Set() };
}

function finishShape(shape) {
  const result = {};
  if (shape.number !== undefined) {
    result.number = getNumberRange(shape.number);
  }
  if (shape.textKind !== undefined) {
    result.text = shape.textKind;
  } else if (shape.strings.size > 0) {
    result.values = getAllowedValues(shape);
  }
  if (shape.booleans.size > 0) {
    result.booleans = shape.literalBoolean === undefined ? [true, false] : [shape.literalBoolean];
  }
  if (shape.hasNull) {
    result.nullable = true;
  }
  if (shape.array !== undefined) {
    result.array = {
      min: Math.min(shape.array.min, 1),
      max: Math.max(shape.array.max, Math.min(ABSOLUTE_ARRAY_LIMIT, Math.max(shape.array.max + 2, 4))),
      items: finishShape(shape.array.items),
    };
  }
  if (shape.families.size > 1) {
    throw new Error(`One position resolved to several families: ${[...shape.families].join(", ")}`);
  }
  if (shape.families.size === 1) {
    result.family = [...shape.families][0];
  }
  return result;
}

function keepMinimalKeySets(keySets) {
  const unique = [...new Set(keySets)]
    .map((keys) => JSON.parse(keys))
    .sort((left, right) => left.length - right.length);
  const minimal = [];
  for (const keys of unique) {
    if (!minimal.some((kept) => kept.every((key) => keys.includes(key)))) {
      minimal.push(keys);
    }
  }
  return minimal;
}

export function getAuthorScript(compiled) {
  return Object.fromEntries(Object.entries(compiled).filter(([key]) => !BOOKKEEPING_KEYS.has(key)));
}

export function buildScriptGrammar({ effects, types, onAction = () => {} }) {
  const families = new Map();
  const baseKeys = new Map();
  const undeclared = new Set();
  const builtInReferences = new Set();
  let reads = new Set();
  let binds = new Set();
  let currentCardId = "";

  function getFamily({ name, value }) {
    if (!families.has(name)) {
      const declared = types.describeFamily(name);
      const isDiscriminated = declared === undefined ? typeof value.kind === "string" : declared.isDiscriminated;
      families.set(name, {
        discriminator: FAMILY_DISCRIMINATORS[name] ?? (isDiscriminated ? "kind" : undefined),
        inherits: declared?.inherits,
        variants: new Map(),
      });
    }
    return families.get(name);
  }

  function learnString({ shape, value, type, family, variant, key }) {
    const role = ROLE_BY_KEY.get(key);
    if (role !== undefined) {
      shape.textKind = role;
      if (role === "binds") {
        binds.add(value);
      }
      if (role === "reads") {
        reads.add(value);
      }
      return;
    }
    const isOpenGrant = key === "tokens" && family === "Action" && OPEN_GRANTS.has(variant.split("/")[1]);
    const isNameMatch = key === "tokens" && family !== "Action";
    const isOpen = !type.isLiteral && !CLOSED_POSITIONS.has(`${family}.${key}`);
    if (isOpen && CARD_ID_KEYS.has(key)) {
      shape.textKind = "cardId";
    } else if (isOpen && PROSE_KEYS.has(key)) {
      shape.textKind = "prose";
    } else if (isOpen && (NAME_KEYS.has(key) || isOpenGrant || isNameMatch)) {
      shape.textKind = "name";
    } else {
      shape.strings.add(value);
      shape.isLiteral = type.isLiteral === true;
    }
  }

  function learnValue({ shape, value, type, family, variant, key }) {
    if (value === null) {
      shape.hasNull = true;
    } else if (typeof value === "string") {
      learnString({ shape, value, type, family, variant, key });
    } else if (typeof value === "number") {
      if (!Number.isInteger(value)) {
        throw new Error(`${family}.${key} holds a fraction: ${value}`);
      }
      shape.number = {
        min: Math.min(value, shape.number?.min ?? value),
        max: Math.max(value, shape.number?.max ?? value),
      };
    } else if (typeof value === "boolean") {
      shape.booleans.add(value);
      shape.literalBoolean = type.literalBoolean;
    } else if (Array.isArray(value)) {
      shape.array ??= { min: value.length, max: value.length, items: createShape() };
      shape.array.min = Math.min(shape.array.min, value.length);
      shape.array.max = Math.max(shape.array.max, value.length);
      for (const item of value) {
        learnValue({ shape: shape.array.items, value: item, type: type.item ?? {}, family, variant, key });
      }
    } else {
      const name = type.family ?? `${family}.${key}`;
      shape.families.add(name);
      learnObject({ name, value });
    }
  }

  function getVariantName({ name, discriminator, value }) {
    if (discriminator === undefined) {
      return "";
    }
    const kind = value[discriminator];
    const refinement = name === "Action" ? ACTION_REFINEMENTS[kind] : undefined;
    if (refinement === undefined) {
      return kind;
    }
    return `${kind}/${typeof value[refinement] === "string" ? value[refinement] : typeof value[refinement]}`;
  }

  function learnObject({ name, value }) {
    if (name === "Action") {
      onAction({ cardId: currentCardId, action: value });
    }
    const family = getFamily({ name, value });
    const variantName = getVariantName({ name, discriminator: family.discriminator, value });
    if (!family.variants.has(variantName)) {
      family.variants.set(variantName, { keys: new Map(), keySets: [] });
    }
    const variant = family.variants.get(variantName);
    const essential = [];
    for (const [key, entry] of Object.entries(value)) {
      if (name === "CompiledCard" && BOOKKEEPING_KEYS.has(key)) {
        continue;
      }
      const property = types.describeProperty({ family: name, kind: value.kind, key });
      if (property === undefined) {
        undeclared.add(`${name}:${variantName}.${key}`);
      }
      const isBase = property?.isBase === true;
      const store = isBase ? getBaseKeys(value.kind) : variant.keys;
      if (!store.has(key)) {
        store.set(key, createShape());
      }
      learnValue({
        shape: store.get(key),
        value: entry,
        type: property?.type ?? {},
        family: name,
        variant: variantName,
        key,
      });
      const isAnnotation = PROSE_KEYS.has(key) || ROLE_BY_KEY.get(key) === "label";
      if (
        key !== family.discriminator &&
        (property?.isRequired || (!isBase && !isAnnotation && typeof entry !== "boolean"))
      ) {
        essential.push(key);
      }
    }
    variant.keySets.push(JSON.stringify(essential.sort()));
  }

  function getBaseKeys(kind) {
    if (!baseKeys.has(kind)) {
      baseKeys.set(kind, new Map());
    }
    return baseKeys.get(kind);
  }

  for (const [cardId, compiled] of Object.entries(effects)) {
    currentCardId = cardId;
    reads = new Set();
    binds = new Set();
    learnObject({ name: "CompiledCard", value: getAuthorScript(compiled) });
    for (const reference of reads) {
      if (!binds.has(reference)) {
        builtInReferences.add(reference);
      }
    }
  }

  const finishKeys = (keys) => sortRecord([...keys].map(([key, shape]) => [key, finishShape(shape)]));
  const finished = {};
  for (const [name, family] of [...families].sort(([left], [right]) => (left < right ? -1 : 1))) {
    const variants = {};
    for (const [variantName, variant] of [...family.variants].sort(([left], [right]) => (left < right ? -1 : 1))) {
      const inherited = name === "Action" ? baseKeys.get(variantName.split("/")[0]) : undefined;
      const parent = family.inherits === undefined ? undefined : families.get(family.inherits)?.variants.get("");
      const needs = keepMinimalKeySets(variant.keySets).filter((keys) => keys.length > 0);
      const isOptional = variant.keySets.includes("[]");
      variants[variantName] = {
        keys: finishKeys([...(parent?.keys ?? []), ...(inherited ?? []), ...variant.keys]),
        ...(isOptional || needs.length === 0 ? {} : { needs }),
      };
    }
    finished[name] = {
      ...(family.discriminator === undefined ? {} : { discriminator: family.discriminator }),
      ...(name === "Action" ? { refinements: ACTION_REFINEMENTS } : {}),
      variants,
    };
  }

  finished.CompiledCard.variants[""].keys.effects.array.min = 0;

  return {
    grammar: { builtInReferences: [...builtInReferences].sort(), families: finished },
    undeclared: [...undeclared].sort(),
  };
}
