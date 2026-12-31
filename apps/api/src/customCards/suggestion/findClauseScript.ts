import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { adaptScriptPiece } from "#api/customCards/suggestion/adaptScriptPiece";
import type { ClauseScript } from "#api/customCards/suggestion/ClauseScript";
import { findExactWording } from "#api/customCards/suggestion/findExactWording";
import { findTemplate } from "#api/customCards/suggestion/findTemplate";
import { getOfficialValues } from "#api/customCards/suggestion/getOfficialValues";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { placeInSection } from "#api/customCards/suggestion/placeInSection";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

type Params = { index: SuggestionIndex; section: CustomTextSection; text: string };

export function findClauseScript({ index, section, text }: Params): ClauseScript | undefined {
  const { template: wording, values } = readClauseTemplate({ text, reminders: index.reminders });
  const template = findTemplate({
    index,
    templates: index.templates,
    key: getTemplateKey({ section, template: wording }),
  });
  if (template === undefined) {
    return undefined;
  }
  const exact = findExactWording({ template, values });
  const officialValues = getOfficialValues({ values, officialNames: index.officialNames });
  const found = exact ?? adaptScriptPiece({ template, values: officialValues });
  return (
    found && {
      match: (exact && !template.isRecolored ? CustomClauseMatch.EXACT : CustomClauseMatch.ADAPTED).value,
      piece: placeInSection({ piece: found.piece, section }),
      cardIds: found.cardIds,
    }
  );
}
