import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import { getOfficialValues } from "#api/customCards/suggestion/getOfficialValues";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { placeInSection } from "#api/customCards/suggestion/placeInSection";
import { printCosts } from "#api/customCards/suggestion/printCosts";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import { readSentenceActions } from "#api/customCards/suggestion/readSentenceActions";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import { splitTemplateKey } from "#api/customCards/suggestion/splitTemplateKey";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { TimingGroup } from "#api/customCards/suggestion/TimingGroup";

type Params = { index: SuggestionIndex; section: CustomTextSection; text: string };

export function findAssembledScript({ index, section, text }: Params): ClauseScript | undefined {
  const { template, values } = readClauseTemplate({ text, reminders: index.reminders });
  const { timing, body } = splitTemplateKey(getTemplateKey({ section, template }));
  const frame = index.timingFrames.get(timing);
  if (frame === undefined) {
    return undefined;
  }
  const isContinuous = frame.group === TimingGroup.CONTINUOUS.value;
  const found = readSentenceActions({
    isWholeSentence: true,
    sentenceParts: index.sentenceParts,
    part: (isContinuous ? SentencePart.CONTINUOUS_ACTION : SentencePart.ACTION).value,
    clause: { template: body, values: getOfficialValues({ values, officialNames: index.officialNames }) },
  });
  const actions = found && printCosts({ text, actions: found.actions });
  return (
    actions && {
      match: CustomClauseMatch.COMBINED.value,
      piece: placeInSection({
        piece: { effects: frame.effects.map((effect) => ({ ...effect, actions })) },
        section,
      }),
      cardIds: [...new Set(found.cardIds)],
    }
  );
}
