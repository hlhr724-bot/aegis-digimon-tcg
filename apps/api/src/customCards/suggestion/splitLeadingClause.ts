import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import { sliceClauseTemplate } from "#api/customCards/suggestion/sliceClauseTemplate";

export type LeadingClause = { part: SentencePart; lead: ClauseTemplate; rest: ClauseTemplate };

const { TRIGGER, CONDITION, COST } = SentencePart;
const partByWord: Readonly<Record<string, SentencePart>> = {
  when: TRIGGER.value,
  if: CONDITION.value,
  by: COST.value,
};
const leadingClause = /^(when|if|by)(?: |(?=\[\*\]))[^.:・"]*?,(?!\[|or |and )/;

export function splitLeadingClause(clause: ClauseTemplate): LeadingClause | undefined {
  const [lead, word = ""] = leadingClause.exec(clause.template) ?? [];
  const part = partByWord[word];
  if (lead === undefined || part === undefined) {
    return undefined;
  }
  return {
    part,
    lead: sliceClauseTemplate({ clause, start: 0, end: lead.length - 1 }),
    rest: sliceClauseTemplate({ clause, start: lead.length }),
  };
}
