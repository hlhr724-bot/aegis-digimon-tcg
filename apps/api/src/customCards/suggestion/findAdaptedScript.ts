import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { bindWordingValues } from "#api/customCards/suggestion/bindWordingValues";
import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import { dropImpliedKinds } from "#api/customCards/suggestion/dropImpliedKinds";
import { findTemplate } from "#api/customCards/suggestion/findTemplate";
import { getOfficialValues } from "#api/customCards/suggestion/getOfficialValues";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import type { LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";
import { listSlotContexts } from "#api/customCards/suggestion/listSlotContexts";
import { placeInSection } from "#api/customCards/suggestion/placeInSection";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import { rewriteColorCount } from "#api/customCards/suggestion/rewriteColorCount";
import { rewritePiece } from "#api/customCards/suggestion/rewritePiece";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

type Params = {
  index: SuggestionIndex;
  section: CustomTextSection;
  text: string;
  isUsable: (found: ClauseScript) => boolean;
};

export function findAdaptedScript({ index, section, text, isUsable }: Params): ClauseScript | undefined {
  const clause = readClauseTemplate({ text, reminders: index.reminders });
  const templateKey = getTemplateKey({ section, template: clause.template });
  const contexts = listSlotContexts(templateKey);
  const values = getOfficialValues({ values: clause.values, officialNames: index.officialNames });
  const {
    wordings = [],
    contested = [],
    isRecolored,
  } = findTemplate({ index, templates: index.templates, key: templateKey }) ?? {};
  const isPrintedAs = (source: LearnedWording) =>
    source.values.every((value, slot) => hasSameClauseValue(value, values[slot]));
  const sources = [...contested.filter(isPrintedAs), ...wordings, ...contested];
  for (const source of sources) {
    const bindings = bindWordingValues({ source, values, contexts, meanings: index.slotMeanings });
    const rewritten = bindings && rewritePiece({ source, values, bindings, template: clause.template });
    const piece = rewritten && rewriteColorCount({ piece: rewritten, contexts, values });
    if (piece) {
      const newNames = values.filter(
        (value, slot): value is string => typeof value === "string" && !hasSameClauseValue(value, source.values[slot]),
      );
      const found = {
        match: (isPrintedAs(source) && !isRecolored ? CustomClauseMatch.EXACT : CustomClauseMatch.ADAPTED).value,
        piece: placeInSection({ piece: dropImpliedKinds({ piece, template: clause.template, newNames }), section }),
        cardIds: source.cardIds,
      };
      if (isUsable(found)) {
        return found;
      }
    }
  }
  return undefined;
}
