import { useMemo, useState } from "react";
import { allCards } from "@aegis/shared/cards/registry";
import type { CardDefinition } from "@aegis/shared/cards/types";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { getOfficialCustomScript } from "@aegis/shared/customCards/script/getOfficialCustomScript";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import { getEffectSection } from "@/customCards/editor/effects/getEffectSection";
import { SentenceEffects } from "@/customCards/editor/effects/SentenceEffects";
import { useReadbackMessages } from "@/customCards/editor/effects/useReadbackMessages";
import { SearchField } from "@/customCards/lab/shared/SearchField";
import { Icons } from "@/design/icons";
import { Alert, Button } from "@/design/primitives";
import { EffectText } from "@/game/EffectText";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/effects/effects.css";

type PrintedTexts = SuggestCustomScriptRequest &
  Pick<CustomCardFacts, "optionName" | "optionColors" | "linkDp" | "linkRequirementText">;

type Props = {
  hasScript: boolean;
  onCopy: (copy: { script: CompiledCard; texts?: PrintedTexts }) => void;
  onClose: () => void;
};

function getPrintedTexts(card: CardDefinition): PrintedTexts {
  const { effectText, inheritedEffectText, securityEffectText, optionEffect, dualEffect } = card;
  return {
    effectText,
    inheritedEffectText,
    securityEffectText,
    linkDp: card.linkDp,
    linkRequirementText: card.linkRequirement,
    linkEffectText: card.linkEffect,
    optionName: card.isDualCard ? dualEffect : undefined,
    optionEffectText: card.isDualCard ? optionEffect : undefined,
    optionColors: card.isDualCard ? (card.optionColorRequirements ?? card.colors) : undefined,
  };
}

const SEARCH_MIN_LENGTH = 2;
const RESULTS_MAX = 30;

export function CopyOfficialDialog({ hasScript, onCopy, onClose }: Props) {
  const { t } = useTranslation();
  const messages = useReadbackMessages();
  const [search, setSearch] = useState("");
  const [cardId, setCardId] = useState<string>();
  const [hasTexts, setHasTexts] = useState(false);
  const words = search.trim().toLowerCase();
  const results = useMemo(() => {
    const isNamed = ({ cardId: id, nameEn }: CardDefinition) => `${id} ${nameEn}`.toLowerCase().includes(words);
    return words.length < SEARCH_MIN_LENGTH
      ? []
      : allCards()
          .filter(
            ({ custom, cardId: id, nameEn, dualEffect, ...result }) =>
              custom === undefined &&
              [
                id,
                nameEn,
                dualEffect,
                result.effectText,
                result.inheritedEffectText,
                result.securityEffectText,
                result.optionEffect,
                result.linkEffect,
              ].some((text) => text?.toLowerCase().includes(words)),
          )
          .sort((first, second) => Number(isNamed(second)) - Number(isNamed(first)))
          .slice(0, RESULTS_MAX);
  }, [words]);
  const card = results.find((result) => result.cardId === cardId);
  const printedTexts = card && getPrintedTexts(card);
  const script = useMemo(() => {
    const official = cardId === undefined ? undefined : getOfficialCustomScript(cardId);
    const validation = official && validateCustomScript(official);
    return validation?.isValid ? validation.script : undefined;
  }, [cardId]);

  function copy() {
    if (!card || !script) {
      return;
    }
    onCopy({ script, ...(hasTexts && { texts: getPrintedTexts(card) }) });
  }

  return (
    <SheetDialog
      size="large"
      title={t("customCards.editor.copy.title")}
      onClose={onClose}
      footer={
        <>
          {card && script ? (
            <label className="cc-copy-texts">
              <input type="checkbox" checked={hasTexts} onChange={(event) => setHasTexts(event.target.checked)} />
              <span>{t("customCards.editor.copy.texts")}</span>
            </label>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            {t("customCards.action.cancel")}
          </Button>
          <Button icon={Icons.Copy} disabled={!card || !script} onClick={copy}>
            {t(hasScript ? "customCards.editor.copy.replace" : "customCards.editor.copy.use")}
          </Button>
        </>
      }
    >
      <div className="cc-copy-official">
        <SearchField
          label={t("customCards.editor.copy.search")}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setHasTexts(false);
            setCardId(undefined);
          }}
        />
        {results.length > 0 ? (
          <ul aria-label={t("customCards.editor.copy.results")}>
            {results.map((result) => (
              <li key={result.cardId}>
                <button
                  type="button"
                  aria-pressed={result.cardId === cardId}
                  onClick={() => {
                    if (result.cardId !== cardId) {
                      setHasTexts(false);
                      setCardId(result.cardId);
                    }
                  }}
                >
                  <b>{result.nameEn}</b>
                  <code>{result.cardId}</code>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status">
            {t(words.length < SEARCH_MIN_LENGTH ? "customCards.editor.copy.start" : "customCards.editor.copy.none")}
          </p>
        )}
        {card ? (
          <section className="cc-copy-selected" aria-label={card.nameEn}>
            <figure className="cc-copy-preview">
              <span role="img" aria-label={`${card.nameEn} ${card.cardId}`}>
                <CustomCardFace cardId={card.cardId} />
              </span>
              <figcaption>
                <b>{card.nameEn}</b>
                <code>{card.cardId}</code>
              </figcaption>
            </figure>
            <div className="cc-copy-details">
              {Object.values(CustomTextSection).map(({ value, textKey }) =>
                printedTexts?.[textKey] ? (
                  <div key={value}>
                    <h3>{t(getTextSectionKey(value))}</h3>
                    <p>
                      <EffectText text={printedTexts[textKey]} />
                    </p>
                    {script ? (
                      <SentenceEffects
                        script={script}
                        section={value}
                        effectIndexes={script.effects.flatMap((effect, index) =>
                          getEffectSection({ effect, isDual: card.isDualCard === true }) === value ? [index] : [],
                        )}
                        showsCardDetails={value === CustomTextSection.EFFECT.value}
                        messages={messages}
                      />
                    ) : null}
                  </div>
                ) : null,
              )}
              {script ? null : <Alert tone="warning">{t("customCards.editor.copy.unavailable")}</Alert>}
              {script && hasScript ? <Alert tone="warning">{t("customCards.editor.copy.replaceNote")}</Alert> : null}
            </div>
          </section>
        ) : null}
      </div>
    </SheetDialog>
  );
}
