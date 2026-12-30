import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";

type Params = { clause: ClauseTemplate; start: number; end?: number };

const slot = /#|\[\*\]/g;

export function sliceClauseTemplate({ clause: { template, values }, start, end }: Params): ClauseTemplate {
  const part = template.slice(start, end);
  const firstSlot = template.slice(0, start).match(slot)?.length ?? 0;
  return { template: part, values: values.slice(firstSlot, firstSlot + (part.match(slot)?.length ?? 0)) };
}
