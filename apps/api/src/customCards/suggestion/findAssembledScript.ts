import { findTimingFrame } from "#api/customCards/suggestion/findTimingFrame";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import { findTemplate } from "#api/customCards/suggestion/findTemplate";
import { getOfficialValues } from "#api/customCards/suggestion/getOfficialValues";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { placeInSection } from "#api/customCards/suggestion/placeInSection";
import { printCosts } from "#api/customCards/suggestion/printCosts";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import { readDelayEffect } from "#api/customCards/suggestion/readDelayEffect";
import { readSentenceActions } from "#api/customCards/suggestion/readSentenceActions";
import { readUntimedEffect } from "#api/customCards/suggestion/readUntimedEffect";
import { SentencePart } from "#api/customCards/suggestion/SentencePart";
import { splitTemplateKey } from "#api/customCards/suggestion/splitTemplateKey";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { TimingGroup } from "#api/customCards/suggestion/TimingGroup";

type Params = { index: SuggestionIndex; section: CustomTextSection; text: string };

export function findAssembledScript({ index, section, text }: Params): ClauseScript | undefined {
  const { template, values } = readClauseTemplate({ text, reminders: index.reminders });
  const { timing, body, hasLabels } = splitTemplateKey(getTemplateKey({ section, template }));
  const clause = { template: body, values: getOfficialValues({ values, officialNames: index.officialNames }) };
  if (section === CustomTextSection.EFFECT.value && !hasLabels) {
    const piece = readUntimedEffect(clause);
    return piece && { match: CustomClauseMatch.COMBINED.value, piece, cardIds: [] };
  }
  const frame = findTimingFrame({ index, section, timing });
  if (frame === undefined) {
    return undefined;
  }
  const isContinuous = frame.group === TimingGroup.CONTINUOUS.value;
  if (isContinuous && section === CustomTextSection.EFFECT.value && body.includes("<delay>")) {
    const piece = readDelayEffect({ clause, frame });
    if (piece) {
      return { match: CustomClauseMatch.COMBINED.value, piece, cardIds: [] };
    }
  }
  const found = readSentenceActions({
    isOption: section === CustomTextSection.OPTION.value,
    isAllTurns: frame.effects.every((effect) => effect.trigger === "AllTurns" && !effect.frequency),
    isWholeSentence: true,
    sentenceParts: { get: (key) => findTemplate({ index, templates: index.sentenceParts, key }) },
    part: (isContinuous ? SentencePart.CONTINUOUS_ACTION : SentencePart.ACTION).value,
    clause,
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
