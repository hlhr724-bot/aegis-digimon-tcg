import { learnClauseTemplate } from "#api/customCards/suggestion/learnClauseTemplate";
import type { ClauseObservation, LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { recolorPiece } from "#api/customCards/suggestion/recolorPiece";
import { removeColorWords } from "#api/customCards/suggestion/removeColorWords";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

type Params = {
  index: Pick<SuggestionIndex, "keysByColorlessKey">;
  templates: Pick<ReadonlyMap<string, LearnedTemplate>, "get">;
  key: string;
};

export function findTemplate({ index, templates, key }: Params): LearnedTemplate | undefined {
  return templates.get(key) ?? findRecoloredTemplate({ index, templates, key });
}

function findRecoloredTemplate({ index, templates, key }: Params): LearnedTemplate | undefined {
  const officialKeys = index.keysByColorlessKey.get(removeColorWords(key)) ?? [];
  const observations = officialKeys.flatMap((officialKey) => {
    const { wordings = [], contested = [] } = templates.get(officialKey) ?? {};
    return [...wordings, ...contested].flatMap(({ cardIds, piece: officialPiece, ...wording }): ClauseObservation[] => {
      const piece = recolorPiece({ piece: officialPiece, official: officialKey, printed: key });
      return piece === undefined ? [] : cardIds.map((cardId) => ({ ...wording, cardId, piece }));
    });
  });
  return observations.length > 0 ? { ...learnClauseTemplate(observations), isRecolored: true } : undefined;
}
