import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { scriptRequirementKeys } from "@aegis/shared/customCards/ScriptRequirementKey";
import { serializeRequirement } from "@aegis/shared/customCards/serializeRequirement";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { getSuggestionCatalog } from "#api/customCards/suggestion/getSuggestionCatalog";
import { normalizePrintedNames } from "#api/customCards/suggestion/normalizePrintedNames";
import { readPrintedRequirement } from "#api/customCards/suggestion/readPrintedRequirement";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";

type Params = { script: CompiledCard; effectText?: string };

export function excludePrintedRequirements({ script, effectText }: Params): CompiledCard {
  if (
    !effectText ||
    (!script.printedOnly?.length && !script.printedOnlyClauses?.length) ||
    !scriptRequirementKeys.some((key) => script[key]?.length)
  ) {
    return script;
  }
  const occurrences = new Map<string, number>();
  const { names: officialNames } = getSuggestionCatalog();
  const legacy = new Set(script.printedOnly);
  const rules = splitCardText(effectText).flatMap(({ text }) => {
    const officialText = normalizePrintedNames({ text, officialNames });
    const piece = readPrintedRequirement(officialText);
    if (!piece) {
      return [];
    }
    const occurrence = occurrences.get(text) ?? 0;
    occurrences.set(text, occurrence + 1);
    const printed =
      legacy.delete(text) ||
      script.printedOnlyClauses?.some(
        (line) =>
          line.section === CustomTextSection.EFFECT.value && line.text === text && line.occurrence === occurrence,
      );
    const literal = text === officialText ? undefined : readPrintedRequirement(text);
    return [{ piece, printed, literal }];
  });
  const compiled = { ...script };
  for (const key of scriptRequirementKeys) {
    const values = script[key];
    if (!values?.length) {
      continue;
    }
    const printed = new Set<string>();
    const active = new Map<string, number>();
    const aliases = new Map<string, string>();
    for (const rule of rules) {
      for (const [index, item] of (rule.piece[key] ?? []).entries()) {
        const id = serializeRequirement(item);
        const original = rule.literal?.[key]?.[index];
        if (original) {
          aliases.set(serializeRequirement(original), id);
        }
        if (rule.printed) {
          printed.add(id);
        } else {
          active.set(id, (active.get(id) ?? 0) + 1);
        }
      }
    }
    const kept = values.filter((item) => {
      const stored = serializeRequirement(item);
      const id = aliases.get(stored) ?? stored;
      if (!printed.has(id)) {
        return true;
      }
      const remaining = active.get(id) ?? 0;
      if (!remaining) {
        return false;
      }
      active.set(id, remaining - 1);
      return true;
    });
    if (!kept.length) {
      delete compiled[key];
    } else {
      Object.assign(compiled, { [key]: kept });
    }
  }
  return compiled;
}
