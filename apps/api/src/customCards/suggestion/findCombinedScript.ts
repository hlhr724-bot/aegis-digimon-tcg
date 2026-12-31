import { findTimingFrame } from "#api/customCards/suggestion/findTimingFrame";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { findBodyActions, type BodyActions } from "#api/customCards/suggestion/findBodyActions";
import { findExactWording } from "#api/customCards/suggestion/findExactWording";
import { findTemplate } from "#api/customCards/suggestion/findTemplate";
import { getBodyKey } from "#api/customCards/suggestion/getBodyKey";
import { getEffectBody } from "#api/customCards/suggestion/getEffectBody";
import { getOfficialValues } from "#api/customCards/suggestion/getOfficialValues";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import { placeInSection } from "#api/customCards/suggestion/placeInSection";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import { splitClauseChain } from "#api/customCards/suggestion/splitClauseChain";
import { splitTemplateKey } from "#api/customCards/suggestion/splitTemplateKey";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";
import { TimingGroup } from "#api/customCards/suggestion/TimingGroup";

type Params = { index: SuggestionIndex; section: CustomTextSection; text: string };
type PartParams = { index: SuggestionIndex; frame: TimingFrame; timing: string; part: ClauseTemplate };

const optionalCostPath = /\/(?:cost|abortOnDecline)(?:\/|$)/;

export function findCombinedScript({ index, section, text }: Params): ClauseScript | undefined {
  const clause = readClauseTemplate({ text, reminders: index.reminders });
  const { timing, body } = splitTemplateKey(getTemplateKey({ section, template: clause.template }));
  const frame = findTimingFrame({ index, section, timing });
  if (frame === undefined) {
    return undefined;
  }
  const values = getOfficialValues({ values: clause.values, officialNames: index.officialNames });
  const whole = { template: body, values };
  const known = findSharedBody({ index, frame, part: whole });
  const parts = known === undefined ? findChainParts({ index, frame, timing, part: whole }) : [known];
  if (parts === undefined) {
    return undefined;
  }
  const actions = parts.flatMap((part) => part.actions);
  const effects = frame.effects.map((effect) => ({ ...effect, actions }));
  return {
    match: CustomClauseMatch.COMBINED.value,
    piece: placeInSection({ piece: { effects }, section }),
    cardIds: listSourceCards(parts),
  };
}

function findSharedBody({ index, frame, part }: Omit<PartParams, "timing">): BodyActions | undefined {
  const template = findTemplate({
    index,
    templates: index.bodyTemplates,
    key: getBodyKey({ group: frame.group, body: part.template }),
  });
  return template && findBodyActions({ template, values: part.values });
}

function findChainParts({ index, frame, timing, part }: PartParams): BodyActions[] | undefined {
  if (frame.group === TimingGroup.CONTINUOUS.value) {
    return undefined;
  }
  const found: BodyActions[] = [];
  for (const chained of splitClauseChain(part) ?? []) {
    const known =
      findSharedBody({ index, frame, part: chained }) ??
      findBodyWithSameTiming({ index, frame, timing, part: chained });
    if (
      known === undefined ||
      listScriptLeaves({ value: known.actions }).some(({ path }) => optionalCostPath.test(path))
    ) {
      return undefined;
    }
    found.push(known);
  }
  return found.length > 0 ? found : undefined;
}

function findBodyWithSameTiming({ index, frame, timing, part }: PartParams): BodyActions | undefined {
  const template = findTemplate({ index, templates: index.templates, key: `${timing}${part.template}` });
  const wording = template && findExactWording({ template, values: part.values });
  if (wording === undefined || wording.cardIds.length < suggestionLimits.bodySourcesMin) {
    return undefined;
  }
  const actions = getEffectBody({ frame, piece: wording.piece });
  return actions && { actions, cardIds: wording.cardIds };
}

function listSourceCards(parts: readonly BodyActions[]): string[] {
  const longest = Math.max(...parts.map(({ cardIds }) => cardIds.length));
  const byTurn = Array.from({ length: longest }, (_, turn) => parts.flatMap(({ cardIds }) => cardIds[turn] ?? []));
  return [...new Set(byTurn.flat())];
}
