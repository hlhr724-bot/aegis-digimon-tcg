import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { getBodyKey } from "#api/customCards/suggestion/getBodyKey";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import type { TimedWording } from "#api/customCards/suggestion/learnBodyTemplate";
import type { LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { splitTemplateKey } from "#api/customCards/suggestion/splitTemplateKey";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";

type Params = {
  templates: Iterable<[string, LearnedTemplate]>;
  timingFrames: ReadonlyMap<string, TimingFrame>;
};

const optionTemplateStart = getTemplateKey({ section: CustomTextSection.OPTION.value, template: "" });
const ownCardReference = /\bthis card\b/;

export function groupByBody({ templates, timingFrames }: Params): Map<string, TimedWording[]> {
  const groups = new Map<string, TimedWording[]>();
  for (const [templateKey, { wordings }] of templates) {
    if (templateKey.startsWith(optionTemplateStart)) {
      continue;
    }
    const { timing, body } = splitTemplateKey(templateKey);
    const frame = timingFrames.get(timing);
    if (frame !== undefined && !ownCardReference.test(body)) {
      for (const wording of wordings) {
        addToGroup({ groups, key: getBodyKey({ group: frame.group, body }), item: { frame, wording } });
      }
    }
  }
  return groups;
}
