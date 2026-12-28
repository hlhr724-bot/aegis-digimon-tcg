import type { EvoCost } from "#shared/cards/types";
import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import { customCardLimits } from "#shared/customCards/customCardLimits";
import { dropRefusedFacts } from "#shared/customCards/import/dropRefusedFacts";
import { CardColor, CardKind } from "#shared/schema/enums";

type Result = { facts: Partial<CustomCardFacts>; unplacedLines: string[] };
type Facts = Partial<CustomCardFacts>;
type CardStart = { before: string; cost?: string; colors: CardColor[]; rest: string };
type ReadPart = { facts: Facts; rest: string; unplaced: string[] };
type TextSection = "effectText" | "inheritedEffectText" | "securityEffectText" | "linkEffectText";
type SourceParams = { field: keyof CustomCardFacts; value: unknown };

const COLOR_EMOJI: readonly (readonly [string, CardColor])[] = [
  ["🔴", CardColor.Red],
  ["🔵", CardColor.Blue],
  ["🟡", CardColor.Yellow],
  ["🟢", CardColor.Green],
  ["⚫", CardColor.Black],
  ["🟣", CardColor.Purple],
  ["⚪", CardColor.White],
];
const SECTION_FIELDS: Readonly<Record<string, TextSection>> = {
  Inherited: "inheritedEffectText",
  Security: "securityEffectText",
  Link: "linkEffectText",
};
const DUAL_COST = "D";
const colorRun = `(?:${COLOR_EMOJI.map(([emoji]) => emoji).join("|")})+`;
const costStart = new RegExp(`\\((\\d+|${DUAL_COST})\\)\\s*(${colorRun})\\s*`, "u");
const costlessStart = new RegExp(`^[ ]*()(${colorRun})\\s*(?=[^\\n]*(?:\\n[^\\n]*){0,3}?\\bLv\\.?\\s*\\d)`, "mu");
const optionStart = new RegExp(
  `(?:^|\\s)\\((\\d+)\\)\\s*(${colorRun})?\\s*(\\p{Lu}[^\\n:]*?)\\s*(?::|\\n|$)\\s*(${colorRun})?`,
  "u",
);
const evoCost = new RegExp(`(?<!\\d)(\\d{1,2})\\s*(${colorRun})`, "gu");
const levelLine = /(?:^[ ]*|\s(?=Lv[^\n[<＜|]*\|))Lv\.?\s*(\d+|-)(?:[ ]+([^\n[<＜]+?))?(?=[ ]*(?:\n|\(?\[|[<＜]|$))/m;
const nameLine = /^(.*?)(?:\s+(0|\d{3,})(?:\s*DP)?)?$/;
const inlineTraits = /^(.+?)\s+([^\s/]+\/.+)$/;
const collapsedContent = /[[<＜]|\bLv\.?\s*\d|\b(?:Inherited|Security|Link) [Ee]ffect:/;
const effectStart = /^(?:[[(<＜\-•·●・*]|(?:Inherited|Security|Link) [Ee]ffect:)/;
const sectionStart =
  /^[ ]*(Inherited|Security|Link) [Ee]ffect:?[ ]*$|\b(Inherited|Security|Link) [Ee]ffect:|\((\[Link\][^\n]*?)\)(?=\s|$)|(\[Link\][^\n]*?:\s*Cost\s+\d+)/gm;
const requirementLine = /\((\[(?:Digivolve|DNA Digivolve|Burst Digivolve|App Fusion)\][^\n]*?)\)(?=[\s[(<＜]|$)/g;
const linkDpLine = /^\s*\+\s*(\d+)(?:\s*DP\b)?/;
const editedMark = /\((?:edited|editado|modifié|bearbeitet|modificato|diedit|編集済み?|수정됨|已编辑|已編輯)\)/i;

export function parseCommunityCardText(text: string): Result | undefined {
  if (text.length > customCardLimits.pastedCardTextMaxLength) {
    return undefined;
  }
  const start = findCardStart(normalizeText(text));
  if (start === undefined) {
    return undefined;
  }
  const { before, cost, colors } = start;
  const { card, after } = separateComments(start.rest);
  const level = levelLine.exec(getHeaderArea(card));
  const isDual = cost === DUAL_COST;
  const header = level ? readDigimonHeader({ card, level }) : readTraitHeader(card);
  const option = isDual ? readOptionSide({ text: header.rest, colors }) : undefined;
  const effects = readEffects(option?.rest ?? header.rest);
  const candidate: Facts = {
    ...header.facts,
    kind: level ? header.facts.kind : getEffectKind(effects.facts),
    colors,
    ...(cost !== undefined && !isDual && { playCost: Number(cost) }),
    ...option?.facts,
    ...effects.facts,
  };
  const { facts, refusedTexts } = dropRefusedFacts({ facts: candidate, getSource });
  const unplaced = [before, ...header.unplaced, ...(option?.unplaced ?? []), ...effects.unplaced, ...refusedTexts];
  return { facts, unplacedLines: listLines([...unplaced, ...after].join("\n")) };
}

function normalizeText(text: string): string {
  const withEmoji = COLOR_EMOJI.reduce(
    (current, [emoji, color]) => current.replaceAll(`:${color.toLowerCase()}_circle:`, emoji),
    text,
  );
  return withEmoji
    .replaceAll(/\r\n?/g, "\n")
    .replaceAll(/[\t\p{Zs}]/gu, " ")
    .replaceAll(/[^\P{C}\n]|\uFE0F/gu, "");
}

function listLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function readColorRun(run = ""): CardColor[] {
  return [...run].flatMap((character) => COLOR_EMOJI.find(([emoji]) => emoji === character)?.[1] ?? []);
}

function findCardStart(text: string): CardStart | undefined {
  const match = costStart.exec(text) ?? costlessStart.exec(text);
  if (match === null) {
    return undefined;
  }
  return {
    before: text.slice(0, match.index),
    cost: match[1] || undefined,
    colors: readColorRun(match[2]),
    rest: text.slice(match.index + match[0].length),
  };
}

function separateComments(rest: string): { card: string; after: string[] } {
  const edited = editedMark.exec(rest);
  const written = edited ? rest.slice(0, edited.index) : rest;
  const after = edited ? [rest.slice(edited.index + edited[0].length)] : [];
  const [firstLine = "", ...lines] = written.split("\n");
  if (!collapsedContent.test(firstLine)) {
    return { card: written, after };
  }
  const isCardLine = (line: string) => effectStart.test(line.trim());
  return {
    card: [firstLine.trim().replaceAll(/ {2,}/g, "\n\n"), ...lines.filter(isCardLine)].join("\n"),
    after: [...lines.filter((line) => !isCardLine(line)), ...after],
  };
}

function getHeaderArea(card: string): string {
  const effectIndex = card.search(/\(?[[<＜]/);
  return effectIndex === -1 ? card : card.slice(0, effectIndex);
}

function readDigimonHeader({ card, level }: { card: string; level: RegExpExecArray }): ReadPart {
  const beforeLevel = card.slice(0, level.index);
  const printedLevel = Number(level[1]);
  const evoCosts: EvoCost[] = [...beforeLevel.matchAll(evoCost)].flatMap(([, cost, run]) =>
    readColorRun(run).map((color) => ({
      color,
      level: Number.isNaN(printedLevel) ? 0 : printedLevel - 1,
      memoryCost: Number(cost),
    })),
  );
  const [firstLine = "", ...otherLines] = listLines(beforeLevel.replaceAll(evoCost, "\n"));
  const [, name = "", dp] = nameLine.exec(firstLine) ?? [];
  const [forms = "", ...traits] = (level[2] ?? "").split("|").map(splitTraits);
  const types = traits.at(-1) ?? [];
  const attributes = traits.length > 1 ? (traits[0] ?? []) : [];
  const [form, secondForm, ...otherForms] = forms;
  return {
    facts: {
      kind: printedLevel === customCardLimits.digiEggLevel ? CardKind.DigiEgg : CardKind.Digimon,
      ...(name && { name }),
      ...(dp !== undefined && { dp: Number(dp) }),
      ...(!Number.isNaN(printedLevel) && { level: printedLevel }),
      ...(evoCosts.length > 0 && { evoCosts }),
      ...(form && { form }),
      ...(secondForm && { secondForm }),
      ...(attributes.length > 0 && { attributes }),
      ...(types.length > 0 && { types }),
    },
    rest: card.slice(level.index + level[0].length),
    unplaced: [
      ...otherLines,
      ...(Number.isNaN(printedLevel) ? [`Lv. ${level[1]}`] : []),
      ...otherForms,
      ...traits.slice(1, -1).flat(),
    ],
  };
}

function splitTraits(text: string): string[] {
  return text
    .split("/")
    .map((trait) => trait.trim())
    .filter((trait) => trait !== "");
}

function isTraitLine(line: string): boolean {
  return (
    line !== "" &&
    !/[[\]<>＜＞():]|\.$/.test(line) &&
    (line.includes("/") || line.length <= customCardLimits.traitMaxLength)
  );
}

function readTraitHeader(card: string): ReadPart {
  const [firstLine = "", ...lines] = card.split("\n");
  const effectIndex = firstLine.search(/\s+(?:\(?\[|[<＜]|(?:Inherited|Security|Link) [Ee]ffect:)/);
  const title = (effectIndex === -1 ? firstLine : firstLine.slice(0, effectIndex)).trim();
  const inlineEffect = firstLine.slice(title.length);
  const nextLine = lines[0]?.trim() ?? "";
  if (inlineEffect.trim() === "" && isTraitLine(nextLine)) {
    return { facts: { name: title, types: splitTraits(nextLine) }, rest: lines.slice(1).join("\n"), unplaced: [] };
  }
  const isCollapsed = inlineEffect.trim() !== "" || nextLine === "";
  const [, name = title, traits] = (isCollapsed && inlineTraits.exec(title)) || [];
  return {
    facts: { name, ...(traits !== undefined && { types: splitTraits(traits) }) },
    rest: [inlineEffect, ...lines].join("\n"),
    unplaced: [],
  };
}

function getEffectKind({ effectText = "" }: Facts): CardKind {
  return effectText.includes("[Main]") ? CardKind.Option : CardKind.Tamer;
}

function readOptionSide({ text, colors }: { text: string; colors: CardColor[] }): ReadPart {
  const option = optionStart.exec(text);
  if (option === null) {
    return { facts: {}, rest: text, unplaced: [] };
  }
  const [heading, cost, colorsBefore, optionName, colorsAfter] = option;
  const printedColors = readColorRun(colorsBefore ?? colorsAfter);
  const written = text.slice(option.index + heading.length);
  const { facts, unplaced } = readEffects(written);
  const { effectText: optionEffectText, ...sections } = facts;
  return {
    facts: {
      ...sections,
      playCost: Number(cost),
      optionName,
      optionColors: printedColors.length > 0 ? printedColors : colors.slice(0, customCardLimits.optionColorsMax),
      ...(optionEffectText && { optionEffectText }),
    },
    rest: text.slice(0, option.index),
    unplaced,
  };
}

function readEffects(text: string): Omit<ReadPart, "rest"> {
  const nextCardIndex = text.search(costStart);
  const written = nextCardIndex === -1 ? text : text.slice(0, nextCardIndex);
  const facts: Facts = {};
  const unplaced: string[] = [];
  let field: TextSection | undefined = "effectText";
  let position = 0;

  function closeSection(end: number) {
    const sectionText = written.slice(position, end);
    if (field === undefined) {
      const linkDp = linkDpLine.exec(sectionText);
      if (linkDp) {
        facts.linkDp = Number(linkDp[1]);
      }
      unplaced.push(sectionText.slice(linkDp?.[0].length ?? 0));
      return;
    }
    const { kept, unplaced: comments } = readParagraphs(sectionText);
    if (kept) {
      facts[field] = [facts[field], kept].filter(Boolean).join("\n");
    }
    unplaced.push(...comments);
  }

  for (const marker of written.matchAll(sectionStart)) {
    closeSection(marker.index);
    const requirement = marker[3] ?? marker[4];
    if (requirement !== undefined) {
      facts.linkRequirementText = requirement;
    }
    field = SECTION_FIELDS[marker[1] ?? marker[2] ?? ""];
    position = marker.index + marker[0].length;
  }
  closeSection(written.length);
  return { facts, unplaced: [...unplaced, text.slice(written.length)] };
}

function readParagraphs(text: string): { kept: string; unplaced: string[] } {
  const requirements = [...text.matchAll(requirementLine)].map(([, requirement = ""]) => requirement);
  const paragraphs = text
    .replaceAll(requirementLine, "\n")
    .split(/\n\s*\n/)
    .map(listLines)
    .filter((lines) => lines.length > 0);
  const firstEffect = paragraphs.findIndex((lines) => lines.some((line) => effectStart.test(line)));
  const isComment = ([firstLine = ""]: string[], index: number) =>
    firstEffect !== -1 && index > firstEffect && !effectStart.test(firstLine);
  return {
    kept: [...requirements, ...paragraphs.filter((lines, index) => !isComment(lines, index)).flat()].join("\n"),
    unplaced: paragraphs.filter(isComment).flat(),
  };
}

function getSource({ field, value }: SourceParams): string {
  const getEmoji = (color: CardColor) => COLOR_EMOJI.find((entry) => entry[1] === color)?.[0] ?? "";
  if (field === "evoCosts") {
    const { color, memoryCost } = value as EvoCost;
    return `${memoryCost}${getEmoji(color)}`;
  }
  if (field === "colors" || field === "optionColors") {
    return getEmoji(value as CardColor);
  }
  if (field === "playCost") {
    return `(${String(value)})`;
  }
  if (field === "level") {
    return `Lv. ${String(value)}`;
  }
  return field === "linkDp" ? `+${String(value)}` : String(value);
}
