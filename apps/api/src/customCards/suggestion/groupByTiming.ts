import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import type { LearnedTemplate, LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";
import { splitTemplateKey } from "#api/customCards/suggestion/splitTemplateKey";

export function groupByTiming(templates: Iterable<[string, LearnedTemplate]>): Map<string, LearnedWording[]> {
  const groups = new Map<string, LearnedWording[]>();
  for (const [templateKey, { wordings }] of templates) {
    const { timing, hasLabels } = splitTemplateKey(templateKey);
    for (const wording of hasLabels ? wordings : []) {
      addToGroup({ groups, key: timing, item: wording });
    }
  }
  return groups;
}
