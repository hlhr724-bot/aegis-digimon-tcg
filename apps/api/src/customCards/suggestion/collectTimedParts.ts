import { collectSentenceParts } from "#api/customCards/suggestion/collectSentenceParts";
import { getEffectBody } from "#api/customCards/suggestion/getEffectBody";
import type { ClauseObservation, LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { listSentenceParts } from "#api/customCards/suggestion/listSentenceParts";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import { splitTemplateKey } from "#api/customCards/suggestion/splitTemplateKey";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";
import { TimingGroup } from "#api/customCards/suggestion/TimingGroup";
import { unifyScriptForms } from "#api/customCards/suggestion/unifyScriptForms";

type Params = {
  groups: Map<string, ClauseObservation[]>;
  templateKey: string;
  wordings: LearnedTemplate["wordings"];
  timingFrames: ReadonlyMap<string, TimingFrame>;
  reminders: ReadonlySet<string>;
};

export function collectTimedParts({ groups, templateKey, wordings, timingFrames, reminders }: Params): void {
  const { timing, body } = splitTemplateKey(templateKey);
  const frame = timingFrames.get(timing);
  if (frame === undefined) {
    return;
  }
  const isContinuous = frame.group === TimingGroup.CONTINUOUS.value;
  const part = (isContinuous ? SentencePart.CONTINUOUS_ACTION : SentencePart.ACTION).value;
  for (const { values, piece, cardIds } of wordings.filter(({ derived }) => derived === undefined)) {
    const actions = getEffectBody({ frame, piece });
    if (actions !== undefined) {
      const parts = listSentenceParts({
        part,
        clause: { template: body, values: [...values] },
        actions: unifyScriptForms(actions),
      });
      collectSentenceParts({ groups, parts, cardIds, reminders });
    }
  }
}
