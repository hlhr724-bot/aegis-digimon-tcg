import type { SuggestedClause } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { Icons, type IconComponent } from "@/design/icons";
import { Button } from "@/design/primitives";
import { EffectText } from "@/game/EffectText";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type Props = {
  clause: SuggestedClause;
  isStale: boolean;
  onOpenCard: (cardId: string) => void;
  onUseWording: (wording: string) => void;
};

const MATCH_VIEWS: Record<CustomClauseMatch, { icon: IconComponent; labelKey: TranslationKey }> = {
  exact: { icon: Icons.CircleCheck, labelKey: "customCards.editor.clause.exact" },
  adapted: { icon: Icons.CircleCheck, labelKey: "customCards.editor.clause.adapted" },
  similar: { icon: Icons.CircleAlert, labelKey: "customCards.editor.clause.similar" },
  none: { icon: Icons.CircleAlert, labelKey: "customCards.editor.clause.none" },
};

export function ClauseRow({ clause, isStale, onOpenCard, onUseWording }: Props) {
  const { t } = useTranslation();
  const { icon: Icon, labelKey } = MATCH_VIEWS[clause.match];

  function renderCards(cardIds: readonly string[]) {
    return cardIds.length === 0 ? null : (
      <span className="cc-clause-cards">
        <span>{t("customCards.editor.clause.from")}</span>
        {cardIds.map((cardId) => (
          <button
            key={cardId}
            type="button"
            aria-label={t("customCards.editor.clause.openCard", { card: cardId })}
            onClick={() => onOpenCard(cardId)}
          >
            {cardId}
          </button>
        ))}
      </span>
    );
  }

  return (
    <li className="cc-clause" data-match={clause.match}>
      <p>
        <EffectText text={clause.text} />
      </p>
      <span className="cc-clause-state">
        <Icon size={16} />
        {t(labelKey)}
      </span>
      {renderCards(clause.cardIds)}
      {clause.match === CustomClauseMatch.NONE.value ? <small>{t("customCards.editor.clause.noneHelp")}</small> : null}
      {clause.similar.length > 0 ? (
        <ul aria-label={t("customCards.editor.clause.wordings")}>
          {clause.similar.map(({ text, cardIds }) => (
            <li key={text}>
              <p>
                <EffectText text={text} />
              </p>
              {renderCards(cardIds)}
              <Button
                variant="secondary"
                size="sm"
                disabled={isStale}
                aria-label={t("customCards.editor.clause.useNamed", { wording: text })}
                onClick={() => onUseWording(text)}
              >
                {t("customCards.editor.clause.use")}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
