import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CopiedFacts, CopiedFactsChange } from "@/customCards/editor/draft/ScriptDraft";

type Params = CopiedFactsChange & { facts: CustomCardFacts };

export function getFactsBeforeCopy({ facts, before, after }: Params): CopiedFacts {
  const copiedKeys = Object.keys(after) as (keyof CopiedFacts)[];
  return Object.fromEntries(
    copiedKeys
      .filter((key) => JSON.stringify(facts[key]) === JSON.stringify(after[key]))
      .map((key) => [key, before[key]]),
  );
}
