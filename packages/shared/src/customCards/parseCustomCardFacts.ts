import { parseLinkCategories } from "#shared/cards/parseLinkCategories";
import type { EvoCost } from "#shared/cards/types";
import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "#shared/customCards/CustomCardFactsProblem";
import { CustomCardFactsProblemCode } from "#shared/customCards/CustomCardFactsProblemCode";
import { customCardFieldsByKind } from "#shared/customCards/customCardFieldsByKind";
import { customCardLimits } from "#shared/customCards/customCardLimits";
import { customTokenForbiddenFields } from "#shared/customCards/customTokenForbiddenFields";
import { PackRarity } from "#shared/packOpening/PackRarity";
import { CardColor, CardKind } from "#shared/schema/enums";

type Result = { ok: true; facts: CustomCardFacts } | { ok: false; problems: CustomCardFactsProblem[] };
type UnknownRecord = Record<string, unknown>;
type FieldParams = { value: unknown; path: CustomCardFactsProblem["path"]; problems: CustomCardFactsProblem[] };
type NumberParams = FieldParams & { min: number; max: number; step?: number };
type TextParams = FieldParams & { maxLength: number; isMultiline?: boolean };
type ColorParams = FieldParams & { choices?: readonly CardColor[] };
type ColorListParams = ColorParams & { maxItems: number };
type ListParams = FieldParams & { maxItems: number };
type ChoiceParams<Choice extends string> = FieldParams & { choices: readonly Choice[] };
type KindFieldParams = { record: UnknownRecord; kind: CardKind; problems: CustomCardFactsProblem[] };
type RequiredFieldParams = KindFieldParams & { isToken: boolean };
type FilledFieldParams = Omit<KindFieldParams, "kind"> & { fields: readonly (keyof CustomCardFacts)[] };
type LinkSideParams = Omit<KindFieldParams, "kind">;
type UnknownFieldParams = Omit<FieldParams, "value"> & { record: UnknownRecord; fields: readonly string[] };

const factFields: readonly (keyof CustomCardFacts)[] = [
  "name",
  "creatorName",
  "kind",
  "isToken",
  "colors",
  "level",
  "playCost",
  "dp",
  "overflowMemory",
  "evoCosts",
  "form",
  "secondForm",
  "attributes",
  "types",
  "effectText",
  "inheritedEffectText",
  "securityEffectText",
  "optionName",
  "optionEffectText",
  "optionColors",
  "linkDp",
  "linkRequirementText",
  "linkEffectText",
  "rarity",
  "maxCountInDeck",
];
const optionFields = ["optionName", "optionEffectText", "optionColors"] as const;
const linkFields = ["linkDp", "linkRequirementText", "linkEffectText"] as const;
const printedCosts = /\bCost\s+\d+/gi;
const lastPrintedCost = /:\s*Cost\s+\d{1,2}$/i;
const evoCostFields: readonly (keyof EvoCost)[] = ["color", "level", "memoryCost"];
const printedColors = Object.values(CardColor).filter((color) => color !== CardColor.None);
const rarities = Object.values(PackRarity).map((entry) => entry.value);

export function parseCustomCardFacts(input: unknown): Result {
  const problems: CustomCardFactsProblem[] = [];
  if (!isRecord(input)) {
    return { ok: false, problems: [{ path: [], code: CustomCardFactsProblemCode.INVALID_TYPE.value }] };
  }
  reportUnknownFields({ record: input, fields: factFields, path: [], problems });

  const nameText = { problems, maxLength: customCardLimits.cardNameMaxLength };
  const name = readRequiredText({ ...nameText, value: input.name, path: ["name"] });
  const creatorName = readText({
    value: input.creatorName,
    path: ["creatorName"],
    problems,
    maxLength: customCardLimits.creatorNameMaxLength,
  });
  const kind = readChoice({ value: input.kind, path: ["kind"], problems, choices: Object.values(CardKind) });
  if (isAbsent(input.kind)) {
    problems.push({ path: ["kind"], code: CustomCardFactsProblemCode.REQUIRED.value });
  }
  const colors = readColors({ value: input.colors, path: ["colors"], problems, maxItems: customCardLimits.colorsMax });
  const isToken = readFlag({ value: input.isToken, path: ["isToken"], problems });
  if (isToken) {
    reportFilledFields({
      record: input,
      fields: kind === CardKind.Digimon ? customTokenForbiddenFields : ["isToken"],
      problems,
    });
  }
  if (kind !== undefined) {
    reportKindFields({ record: input, kind, isToken, problems });
  }

  const isDigiEgg = kind === CardKind.DigiEgg;
  const level = readNumber({
    value: input.level,
    path: ["level"],
    problems,
    min: isDigiEgg ? customCardLimits.digiEggLevel : customCardLimits.digimonLevelMin,
    max: isDigiEgg ? customCardLimits.digiEggLevel : customCardLimits.digimonLevelMax,
  });
  const playCost = readNumber({
    value: input.playCost,
    path: ["playCost"],
    problems,
    min: 0,
    max: customCardLimits.playCostMax,
  });
  const dp = readNumber({
    value: input.dp,
    path: ["dp"],
    problems,
    min: 0,
    max: customCardLimits.dpMax,
    step: customCardLimits.dpStep,
  });
  const evoCosts = readEvoCosts({ value: input.evoCosts, path: ["evoCosts"], problems });
  if (kind === CardKind.Digimon && isAbsent(input.level) && evoCosts.length > 0) {
    problems.push({ path: ["evoCosts"], code: CustomCardFactsProblemCode.NOT_APPLICABLE.value });
  }
  const traitMaxLength = customCardLimits.traitMaxLength;
  const form = readText({ value: input.form, path: ["form"], problems, maxLength: traitMaxLength });
  const secondForm = readText({
    value: input.secondForm,
    path: ["secondForm"],
    problems,
    maxLength: traitMaxLength,
  });
  if (secondForm && !form) {
    problems.push({ path: ["form"], code: CustomCardFactsProblemCode.REQUIRED.value });
  }
  if (secondForm && secondForm === form) {
    problems.push({ path: ["secondForm"], code: CustomCardFactsProblemCode.DUPLICATE.value });
  }
  const attributes = readTraits({
    value: input.attributes,
    path: ["attributes"],
    problems,
    maxItems: customCardLimits.attributesMax,
  });
  const types = readTraits({ value: input.types, path: ["types"], problems, maxItems: customCardLimits.typesMax });
  const cardText = { problems, maxLength: customCardLimits.cardTextMaxLength, isMultiline: true };
  const effectText = readText({ ...cardText, value: input.effectText, path: ["effectText"] });
  const inheritedEffectText = readText({
    ...cardText,
    value: input.inheritedEffectText,
    path: ["inheritedEffectText"],
  });
  const securityEffectText = readText({ ...cardText, value: input.securityEffectText, path: ["securityEffectText"] });
  const isDual = kind === CardKind.Digimon && optionFields.some((field) => !isEmptyField(input[field]));
  const optionSide = isDual
    ? {
        optionName: readRequiredText({ ...nameText, value: input.optionName, path: ["optionName"] }),
        optionEffectText: readRequiredText({
          ...cardText,
          value: input.optionEffectText,
          path: ["optionEffectText"],
        }),
        optionColors: readColors({
          value: input.optionColors,
          path: ["optionColors"],
          problems,
          choices: colors,
          maxItems: customCardLimits.optionColorsMax,
        }),
      }
    : {};
  if (isDual) {
    reportFilledFields({ record: input, fields: ["inheritedEffectText", "securityEffectText"], problems });
  }
  const isAce = kind === CardKind.Digimon && !isAbsent(input.overflowMemory);
  if (isAce) {
    reportFilledFields({
      record: input,
      fields: isDual ? ["overflowMemory"] : ["securityEffectText"],
      problems,
    });
  }
  const overflowMemory =
    isAce && !isDual
      ? readNumber({
          value: input.overflowMemory,
          path: ["overflowMemory"],
          problems,
          min: customCardLimits.aceOverflowMin,
          max: customCardLimits.aceOverflowMax,
        })
      : undefined;
  const isLink = kind !== undefined && hasLinkFields({ record: input, kind });
  if (isLink) {
    reportFilledFields({
      record: input,
      fields: isDual || isAce ? linkFields : ["inheritedEffectText", "securityEffectText"],
      problems,
    });
  }
  const linkSide = isLink && !isDual && !isAce ? readLinkSide({ record: input, problems }) : {};
  const rarity = readChoice({ value: input.rarity, path: ["rarity"], problems, choices: rarities });
  const maxCountInDeck = readNumber({
    value: input.maxCountInDeck,
    path: ["maxCountInDeck"],
    problems,
    min: customCardLimits.copiesPerDeckRaised,
    max: customCardLimits.copiesPerDeckRaised,
  });

  if (name === undefined || kind === undefined || problems.length > 0) {
    return { ok: false, problems };
  }
  return {
    ok: true,
    facts: {
      name,
      ...(creatorName && { creatorName }),
      kind,
      ...(isToken && { isToken }),
      colors,
      ...(level !== undefined && { level }),
      ...(playCost !== undefined && { playCost }),
      ...(dp !== undefined && { dp }),
      ...(overflowMemory !== undefined && { overflowMemory }),
      evoCosts,
      ...(form && { form }),
      ...(secondForm && { secondForm }),
      attributes,
      types,
      ...(effectText && { effectText }),
      ...(inheritedEffectText && { inheritedEffectText }),
      ...(securityEffectText && { securityEffectText }),
      ...optionSide,
      ...linkSide,
      ...(rarity !== undefined && { rarity }),
      ...(maxCountInDeck !== undefined && { maxCountInDeck }),
    },
  };
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAbsent(value: unknown): boolean {
  return value === undefined || value === null;
}

function isEmptyField(value: unknown): boolean {
  return isAbsent(value) || value === "" || (Array.isArray(value) && value.length === 0);
}

function reportUnknownFields({ record, fields, path, problems }: UnknownFieldParams): void {
  for (const field of Object.keys(record)) {
    if (!fields.includes(field)) {
      problems.push({ path: [...path, field], code: CustomCardFactsProblemCode.UNKNOWN_FIELD.value });
    }
  }
}

function reportFilledFields({ record, fields, problems }: FilledFieldParams): void {
  for (const field of fields) {
    if (!isEmptyField(record[field])) {
      problems.push({ path: [field], code: CustomCardFactsProblemCode.NOT_APPLICABLE.value });
    }
  }
}

function reportKindFields({ record, kind, isToken, problems }: RequiredFieldParams): void {
  const applicable = customCardFieldsByKind[kind];
  const foreign = customCardFieldsByKind[CardKind.Digimon].filter((field) => !applicable.includes(field));
  reportFilledFields({ record, fields: foreign, problems });
  for (const field of isToken ? (["dp"] as const) : (["playCost", "dp"] as const)) {
    if (applicable.includes(field) && isAbsent(record[field])) {
      problems.push({ path: [field], code: CustomCardFactsProblemCode.REQUIRED.value });
    }
  }
}

function hasLinkFields({ record, kind }: Omit<KindFieldParams, "problems">): boolean {
  return customCardFieldsByKind[kind].includes("linkDp") && linkFields.some((field) => !isEmptyField(record[field]));
}

function readLinkSide({ record, problems }: LinkSideParams): Pick<CustomCardFacts, (typeof linkFields)[number]> {
  const linkDp = readRequiredNumber({
    value: record.linkDp,
    path: ["linkDp"],
    problems,
    min: customCardLimits.linkDpMin,
    max: customCardLimits.linkDpMax,
    step: customCardLimits.dpStep,
  });
  const linkRequirementText = readRequiredText({
    value: record.linkRequirementText,
    path: ["linkRequirementText"],
    problems,
    maxLength: customCardLimits.linkRequirementMaxLength,
  });
  if (linkRequirementText && !isLinkRequirement(linkRequirementText)) {
    problems.push({ path: ["linkRequirementText"], code: CustomCardFactsProblemCode.INVALID_VALUE.value });
  }
  const linkEffectText = readText({
    value: record.linkEffectText,
    path: ["linkEffectText"],
    problems,
    maxLength: customCardLimits.cardTextMaxLength,
    isMultiline: true,
  });
  return { linkDp, linkRequirementText, ...(linkEffectText && { linkEffectText }) };
}

function isLinkRequirement(text: string): boolean {
  return (
    parseLinkCategories(text) !== undefined && text.match(printedCosts)?.length === 1 && lastPrintedCost.test(text)
  );
}

function readFlag({ value, path, problems }: FieldParams): boolean {
  if (!isAbsent(value) && typeof value !== "boolean") {
    problems.push({ path, code: CustomCardFactsProblemCode.INVALID_TYPE.value });
  }
  return value === true;
}

function readNumber({ value, path, problems, min, max, step = 1 }: NumberParams): number | undefined {
  if (isAbsent(value)) {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isInteger(value)) {
    problems.push({ path, code: CustomCardFactsProblemCode.INVALID_TYPE.value });
    return undefined;
  }
  if (value < min || value > max) {
    problems.push({ path, code: CustomCardFactsProblemCode.OUT_OF_RANGE.value });
    return undefined;
  }
  if (value % step !== 0) {
    problems.push({ path, code: CustomCardFactsProblemCode.INVALID_VALUE.value });
    return undefined;
  }
  return value;
}

function readText({ value, path, problems, maxLength, isMultiline = false }: TextParams): string | undefined {
  if (isAbsent(value)) {
    return undefined;
  }
  if (typeof value !== "string") {
    problems.push({ path, code: CustomCardFactsProblemCode.INVALID_TYPE.value });
    return undefined;
  }
  const text = value.replaceAll("\r\n", "\n").trim();
  if (text.length > maxLength) {
    problems.push({ path, code: CustomCardFactsProblemCode.TOO_LONG.value });
    return undefined;
  }
  if (/\p{C}/u.test(isMultiline ? text.replaceAll("\n", "") : text)) {
    problems.push({ path, code: CustomCardFactsProblemCode.INVALID_CHARACTERS.value });
    return undefined;
  }
  return text;
}

function readRequiredText(params: TextParams): string | undefined {
  const text = readText(params);
  if (isAbsent(params.value) || text === "") {
    params.problems.push({ path: params.path, code: CustomCardFactsProblemCode.REQUIRED.value });
  }
  return text;
}

function readChoice<Choice extends string>({
  value,
  path,
  problems,
  choices,
}: ChoiceParams<Choice>): Choice | undefined {
  if (isAbsent(value)) {
    return undefined;
  }
  const choice = choices.find((candidate) => candidate === value);
  if (choice === undefined) {
    problems.push({ path, code: CustomCardFactsProblemCode.INVALID_VALUE.value });
  }
  return choice;
}

function readList({ value, path, problems, maxItems }: ListParams): unknown[] {
  if (isAbsent(value)) {
    return [];
  }
  if (!Array.isArray(value)) {
    problems.push({ path, code: CustomCardFactsProblemCode.INVALID_TYPE.value });
    return [];
  }
  if (value.length > maxItems) {
    problems.push({ path, code: CustomCardFactsProblemCode.TOO_MANY.value });
    return [];
  }
  return value;
}

function readColors({ value, path, problems, choices, maxItems }: ColorListParams): CardColor[] {
  if (isEmptyField(value)) {
    problems.push({ path, code: CustomCardFactsProblemCode.REQUIRED.value });
    return [];
  }
  const colors: CardColor[] = [];
  for (const [index, item] of readList({ value, path, problems, maxItems }).entries()) {
    const color = readRequiredColor({ value: item, path: [...path, index], problems, choices });
    if (color === undefined) {
      continue;
    }
    if (colors.includes(color)) {
      problems.push({ path: [...path, index], code: CustomCardFactsProblemCode.DUPLICATE.value });
    }
    colors.push(color);
  }
  return colors;
}

function readRequiredColor({ value, path, problems, choices = printedColors }: ColorParams): CardColor | undefined {
  if (isAbsent(value)) {
    problems.push({ path, code: CustomCardFactsProblemCode.REQUIRED.value });
  }
  return readChoice({ value, path, problems, choices });
}

function readRequiredNumber({ value, path, problems, ...range }: NumberParams): number | undefined {
  if (isAbsent(value)) {
    problems.push({ path, code: CustomCardFactsProblemCode.REQUIRED.value });
  }
  return readNumber({ value, path, problems, ...range });
}

function readTraits({ value, path, problems, maxItems }: ListParams): string[] {
  const traits: string[] = [];
  for (const [index, item] of readList({ value, path, problems, maxItems }).entries()) {
    const itemPath = [...path, index];
    const trait = readText({ value: item, path: itemPath, problems, maxLength: customCardLimits.traitMaxLength });
    if (isAbsent(item) || trait === "") {
      problems.push({ path: itemPath, code: CustomCardFactsProblemCode.REQUIRED.value });
    }
    if (trait === undefined) {
      continue;
    }
    if (traits.includes(trait)) {
      problems.push({ path: itemPath, code: CustomCardFactsProblemCode.DUPLICATE.value });
    }
    traits.push(trait);
  }
  return traits;
}

function readEvoCosts({ value, path, problems }: FieldParams): EvoCost[] {
  const costs: EvoCost[] = [];
  for (const [index, item] of readList({ value, path, problems, maxItems: customCardLimits.evoCostsMax }).entries()) {
    const itemPath = [...path, index];
    if (!isRecord(item)) {
      problems.push({ path: itemPath, code: CustomCardFactsProblemCode.INVALID_TYPE.value });
      continue;
    }
    reportUnknownFields({ record: item, fields: evoCostFields, path: itemPath, problems });
    const color = readRequiredColor({ value: item.color, path: [...itemPath, "color"], problems });
    const level = readRequiredNumber({
      value: item.level,
      path: [...itemPath, "level"],
      problems,
      min: customCardLimits.evoLevelMin,
      max: customCardLimits.evoLevelMax,
    });
    const memoryCost = readRequiredNumber({
      value: item.memoryCost,
      path: [...itemPath, "memoryCost"],
      problems,
      min: 0,
      max: customCardLimits.evoMemoryCostMax,
    });
    if (color === undefined || level === undefined || memoryCost === undefined) {
      continue;
    }
    if (costs.some((cost) => cost.color === color && cost.level === level)) {
      problems.push({ path: itemPath, code: CustomCardFactsProblemCode.DUPLICATE.value });
    }
    costs.push({ color, level, memoryCost });
  }
  return costs;
}
