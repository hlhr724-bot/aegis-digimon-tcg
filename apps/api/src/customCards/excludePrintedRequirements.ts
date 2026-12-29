import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { scriptRequirementKeys } from "@aegis/shared/customCards/ScriptRequirementKey";
import { serializeRequirement } from "@aegis/shared/customCards/serializeRequirement";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { readGrantedEvolution } from "#api/customCards/suggestion/readGrantedEvolution";
import { readRequirementLine } from "#api/customCards/suggestion/readRequirementLine";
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
  const legacy = new Set(script.printedOnly);
  const rules = splitCardText(effectText).flatMap(({ text }) => {
    const piece = readRequirementLine(text) ?? readGrantedEvolution(text);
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
    return [{ piece, printed }];
  });
  const compiled = { ...script };
  for (const key of scriptRequirementKeys) {
    const values = script[key];
    if (!values?.length) {
      continue;
    }
    const printed = new Set<string>();
    const active = new Map<string, number>();
    for (const rule of rules) {
      for (const item of rule.piece[key] ?? []) {
        const id = serializeRequirement(item);
        if (rule.printed) {
          printed.add(id);
        } else {
          active.set(id, (active.get(id) ?? 0) + 1);
        }
      }
    }
    const kept = values.filter((item) => {
      const id = serializeRequirement(item);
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
