import { useId, useMemo, useState } from "react";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { parseCommunityCardText } from "@aegis/shared/customCards/import/parseCommunityCardText";
import type { CardColor } from "@aegis/shared/schema/enums";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { getPastedFactsChange } from "@/customCards/editor/details/getPastedFactsChange";
import { PasteCardExample } from "@/customCards/editor/details/PasteCardExample";
import { pastedFieldKeys } from "@/customCards/editor/details/pastedFieldKeys";
import { Alert, Button } from "@/design/primitives";
import type { COLOR_KEYS } from "@/design/theme";
import type { Translate } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/pasteCardDialog.css";

type Props = {
  facts: CustomCardFacts;
  onApply: (change: Partial<CustomCardFacts>) => void;
  onClose: () => void;
};
type PastedField = keyof typeof pastedFieldKeys;
type ValueParams = { facts: Partial<CustomCardFacts>; field: PastedField; t: Translate };

const FIELDS = Object.keys(pastedFieldKeys) as PastedField[];
const HEADER_EXAMPLE = "(3)🟡 Lexamon 2000";

function getValueText({ facts, field, t }: ValueParams): string {
  const getColor = (color: CardColor) => t(`game.color.${color as (typeof COLOR_KEYS)[number]}`);
  if (field === "kind" && facts.kind) {
    return t(`library.kind.${facts.kind}`);
  }
  if (field === "colors" || field === "optionColors") {
    return (facts[field] ?? []).map(getColor).join(", ");
  }
  if (field === "evoCosts") {
    return (facts.evoCosts ?? [])
      .map(({ color, level, memoryCost }) => `${getColor(color)} Lv.${level}: ${memoryCost}`)
      .join(", ");
  }
  const value = facts[field];
  return Array.isArray(value) ? value.join(", ") : String(value);
}

export function PasteCardDialog({ facts, onApply, onClose }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState("");
  const card = useMemo(() => parseCommunityCardText(text), [text]);
  const pasted = card && getPastedFactsChange({ facts, pastedFacts: card.facts });
  const replacedLabels = FIELDS.filter((field) => pasted?.replacedFields.includes(field)).map((field) =>
    t(pastedFieldKeys[field]),
  );
  const isDualCost = (field: PastedField) => field === "playCost" && card?.facts.optionName !== undefined;

  return (
    <SheetDialog
      size="large"
      title={t("customCards.editor.paste.title")}
      closeOnBackdrop={text === ""}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("customCards.action.cancel")}
          </Button>
          <Button disabled={!pasted} onClick={() => pasted && onApply(pasted.change)}>
            {t("customCards.editor.paste.apply")}
          </Button>
        </>
      }
    >
      <div className="cc-paste-card">
        <div className="aegis-field">
          <label className="aegis-field__label" htmlFor={id}>
            {t("customCards.editor.paste.label")}
          </label>
          <textarea
            id={id}
            className="aegis-field__control"
            rows={8}
            maxLength={customCardLimits.pastedCardTextMaxLength}
            value={text}
            aria-describedby={`${id}-hint`}
            onChange={(event) => setText(event.target.value)}
          />
          <span id={`${id}-hint`} className="aegis-field__message">
            {t("customCards.editor.paste.hint", { example: HEADER_EXAMPLE })}
          </span>
        </div>
        {card ? null : <PasteCardExample />}
        {text.trim() !== "" && !card ? (
          <Alert tone="warning">{t("customCards.editor.paste.unknown", { example: HEADER_EXAMPLE })}</Alert>
        ) : null}
        {replacedLabels.length > 0 ? (
          <Alert tone="warning" title={t("customCards.editor.paste.replaced")}>
            {replacedLabels.join(", ")}
          </Alert>
        ) : null}
        {card ? (
          <section aria-labelledby={`${id}-filled`}>
            <h3 id={`${id}-filled`}>{t("customCards.editor.paste.filled")}</h3>
            <dl>
              {FIELDS.filter((field) => card.facts[field] !== undefined).map((field) => (
                <div key={field}>
                  <dt>{t(isDualCost(field) ? "library.rowUseCost" : pastedFieldKeys[field])}</dt>
                  <dd>{getValueText({ facts: card.facts, field, t })}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
        {card && card.unplacedLines.length > 0 ? (
          <section aria-labelledby={`${id}-unplaced`}>
            <h3 id={`${id}-unplaced`}>{t("customCards.editor.paste.unplaced")}</h3>
            <p>{t("customCards.editor.paste.unplacedNote")}</p>
            <ul>
              {card.unplacedLines.map((line, index) => (
                <li key={index}>{line}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </SheetDialog>
  );
}
