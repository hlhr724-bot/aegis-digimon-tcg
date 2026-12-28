import { allCards } from "@aegis/shared/cards/registry";
import {
  assemblyRequirementFor,
  compiledEffects,
  digivolutionRequirementsFor,
  digiXrosRequirementFor,
  dnaDigivolutionRequirementsFor,
} from "@aegis/shared/effects/data";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { describe, expect, it } from "vitest";
import { readKeywordLine } from "#api/customCards/suggestion/readKeywordLine";
import { readRequirementLine } from "#api/customCards/suggestion/readRequirementLine";
import { readRuleLine } from "#api/customCards/suggestion/readRuleLine";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import type { ScriptRequirementKey } from "#api/customCards/suggestion/ScriptRequirementKey";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";

type Fields = Record<string, unknown>;
type Reference = { match: string; tokens: string[] };
type RebuiltCard = { cardId: string; rebuilt: string[]; official: string[] };

const referenceFields: Readonly<Record<string, string>> = {
  names: "name",
  namesExact: "nameExact",
  traits: "trait",
  traitSubstrings: "trait",
  traitContains: "trait",
  texts: "text",
  namesInText: "text",
  printedKeywords: "text",
};
const levelFields: Readonly<Record<string, string>> = { level: "eq", levelMax: "lte", levelMin: "gte" };
const fieldsWithoutRule = new Set(["kinds", "kind", "controller", "desc", "isAlternate"]);
const ownStackFields = new Set(["zone", "hostFilter", "isSelfRef"]);
const officialCards = allCards().filter(({ isToken }) => !isToken);

function getReferenceKey({ match, token }: { match: string; token: string }): string {
  return `${match === "traitContains" ? "trait" : match}:${token.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")}`;
}

function listReferences(fields: Fields): string[] {
  const named = Object.entries(referenceFields).flatMap(([key, match]): Reference[] =>
    Array.isArray(fields[key]) ? [{ match, tokens: fields[key] as string[] }] : [],
  );
  const mixed = (fields.nameOrTrait ?? []) as Reference[];
  return [...named, ...mixed].flatMap(({ match, tokens }) => tokens.map((token) => getReferenceKey({ match, token })));
}

function listAlternatives(fields: Fields): string[] {
  const facts = Object.entries(fields).flatMap(([key, value]) => {
    if (key in referenceFields || key === "nameOrTrait" || fieldsWithoutRule.has(key) || ownStackFields.has(key)) {
      return [];
    }
    if (key === "costReduction" && typeof fields.count === "number") {
      return [];
    }
    if (key in levelFields) {
      return [`level ${levelFields[key]} ${String(value)}`];
    }
    if (key === "levels") {
      return (value as number[]).map((level) => `level eq ${level}`);
    }
    if (key === "levelComparison") {
      const { op, value: level } = value as { op: string; value: number };
      return [`level ${op} ${level}`];
    }
    if (key === "color" || key === "colors" || key === "baseColors") {
      return [`colors ${[value].flat().sort().join()}`];
    }
    if (key === "materials") {
      return [`materials ${(value as Fields[]).map(formatMaterial).sort().join(" + ")}`];
    }
    return [`${key} ${JSON.stringify(value)}`];
  });
  const references = [...new Set(listReferences(fields))];
  return (references.length > 0 ? references : [""]).map((reference) => [...facts.sort(), reference].join("; "));
}

function formatMaterial(material: Fields): string {
  return `(${listAlternatives({ count: 1, ...material })
    .sort()
    .join(" or ")})`;
}

function foldExactNames(facts: readonly string[]): string[] {
  return facts.map((fact) => fact.replaceAll("nameExact:", "name:"));
}

function rebuildCards({
  read,
  listFacts,
}: {
  read: (text: string) => ScriptPiece | undefined;
  listFacts: (piece: ScriptPiece) => string[];
}): RebuiltCard[] {
  return officialCards.flatMap(({ cardId, effectText = "" }) => {
    const rebuilt = splitCardText(effectText).flatMap(({ text }) => {
      const piece = read(text);
      return piece ? listFacts(piece) : [];
    });
    const official = rebuilt.length > 0 ? listFacts(getOfficialPiece(cardId)) : [];
    return official.length > 0 ? [{ cardId, rebuilt, official }] : [];
  });
}

function getRebuiltRate(cards: readonly RebuiltCard[]): number {
  const same = cards.filter(({ rebuilt, official }) => {
    const known = new Set(foldExactNames(official));
    return foldExactNames(rebuilt).every((fact) => known.has(fact));
  });
  return same.length / cards.length;
}

function listRequirementFacts(key: ScriptRequirementKey) {
  return (piece: ScriptPiece) =>
    ((piece[key] ?? []) as unknown as Fields[]).flatMap((requirement) => listAlternatives(requirement));
}

function getOfficialPiece(cardId: string): ScriptPiece {
  const { effects = [], ...card } = compiledEffects[cardId] ?? {};
  return {
    ...card,
    effects,
    digivolutionRequirement: digivolutionRequirementsFor(cardId),
    dnaDigivolveRequirement: dnaDigivolutionRequirementsFor(cardId),
    digiXrosRequirement: digiXrosRequirementFor(cardId),
    assemblyRequirement: assemblyRequirementFor(cardId),
  };
}

function listEffectFields(effects: readonly CardEffect[]): Fields[] {
  const found: Fields[] = [];
  JSON.stringify(effects, (_key, value: unknown) => {
    found.push((value ?? {}) as Fields);
    return value;
  });
  return found;
}

function listGrantFacts({ effects }: ScriptPiece): string[] {
  return listEffectFields(effects).flatMap(({ grant, tokens }) =>
    grant === "name" || grant === "trait"
      ? (tokens as string[]).map((token) => getReferenceKey({ match: grant, token }))
      : [],
  );
}

function listKeywordFacts({ effects }: ScriptPiece): string[] {
  return listEffectFields(effects).flatMap(({ keyword, amount, raw, playedByDecode, target }) => {
    if (playedByDecode === true) {
      const { filter, orFilters = [] } = target as { filter: Fields; orFilters?: Fields[] };
      return [filter, ...orFilters].flatMap(listAlternatives);
    }
    const isListed = typeof keyword === "string" && /^(?:Decode|Partition|Decoy|Digisorption)$/.test(keyword);
    const specifier = /\((.*)\)/.exec(String(raw))?.[1] ?? "";
    return isListed
      ? [`${keyword} ${String(amount ?? "")} ${specifier.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")}`]
      : [];
  });
}

describe("printed rules of every official card, read without its script", () => {
  it.each<{ key: ScriptRequirementKey; rebuiltMin: number }>([
    { key: "digivolutionRequirement", rebuiltMin: 1_300 },
    { key: "dnaDigivolveRequirement", rebuiltMin: 70 },
    { key: "assemblyRequirement", rebuiltMin: 70 },
    { key: "digiXrosRequirement", rebuiltMin: 70 },
    { key: "appFusionRequirement", rebuiltMin: 30 },
  ])("gives back the official $key", ({ key, rebuiltMin }) => {
    const cards = rebuildCards({
      read: readRequirementLine,
      listFacts: listRequirementFacts(key),
    });
    expect(cards.length).toBeGreaterThanOrEqual(rebuiltMin);
    expect(getRebuiltRate(cards)).toBeGreaterThanOrEqual(0.95);
    const looserNames = cards.flatMap(({ cardId, rebuilt, official }) =>
      rebuilt
        .filter((fact) => !official.includes(fact) && official.includes(fact.replaceAll("name:", "nameExact:")))
        .map((fact) => `${cardId} ${fact}`),
    );
    expect(looserNames).toEqual([]);
  });

  it("gives back the official keywords with a specifier", () => {
    const cards = rebuildCards({
      read: (text) => readKeywordLine({ text, isInherited: false }),
      listFacts: listKeywordFacts,
    });
    expect(cards.length).toBeGreaterThanOrEqual(60);
    expect(getRebuiltRate(cards)).toBeGreaterThanOrEqual(0.95);
  });

  it("gives back the official name and trait rules", () => {
    const cards = rebuildCards({ read: readRuleLine, listFacts: listGrantFacts });
    expect(cards.length).toBeGreaterThanOrEqual(115);
    expect(getRebuiltRate(cards)).toBeGreaterThanOrEqual(0.95);
  });
});
