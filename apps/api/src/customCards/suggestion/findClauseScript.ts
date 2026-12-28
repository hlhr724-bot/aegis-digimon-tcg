import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { adaptScriptPiece } from "#api/customCards/suggestion/adaptScriptPiece";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

type Params = { index: SuggestionIndex; section: CustomTextSection; text: string };
type ClauseScript = { match: CustomClauseMatch; piece: ScriptPiece; cardIds: string[] };

export function findClauseScript({ index, section, text }: Params): ClauseScript | undefined {
  const { template: wording, values } = readClauseTemplate({ text, reminders: index.reminders });
  const template = index.templates.get(getTemplateKey({ section, template: wording }));
  if (template === undefined) {
    return undefined;
  }
  const exact = template.wordings.find((known) =>
    known.values.every((value, slot) => hasSameClauseValue(value, values[slot])),
  );
  const officialValues = values.map((value) =>
    typeof value === "string" ? (index.officialNames.get(value.toLowerCase()) ?? value) : value,
  );
  const found = exact ?? adaptScriptPiece({ template, values: officialValues });
  return (
    found && {
      match: (exact ? CustomClauseMatch.EXACT : CustomClauseMatch.ADAPTED).value,
      piece: placeInSection({ piece: found.piece, section }),
      cardIds: found.cardIds,
    }
  );
}

function placeInSection({ piece, section }: { piece: ScriptPiece; section: CustomTextSection }): ScriptPiece {
  const isInherited = section === CustomTextSection.INHERITED.value;
  return {
    ...piece,
    effects: piece.effects.map(({ isInherited: _, effectKey: __, ...effect }) => ({
      ...effect,
      ...(isInherited && { isInherited }),
    })),
  };
}
