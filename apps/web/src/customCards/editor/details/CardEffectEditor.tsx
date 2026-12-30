import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { SheetDialog } from "@/customCards/components/SheetDialog";
import { CardTextField } from "@/customCards/editor/details/CardTextField";
import { getFactsProblem } from "@/customCards/editor/details/getFactsProblem";
import { getFactsProblemMessage } from "@/customCards/editor/details/getFactsProblemMessage";
import { listTextSections } from "@/customCards/editor/draft/listTextSections";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  facts: CustomCardFacts;
  problems: readonly CustomCardFactsProblem[];
  section: CustomTextSection;
  isSheet: boolean;
  onSelect: (section: CustomTextSection) => void;
  onClose: () => void;
  onChange: (change: Partial<CustomCardFacts>) => void;
  onOpenEffects: () => void;
};

export function CardEffectEditor({
  facts,
  problems,
  section,
  isSheet,
  onSelect,
  onChange,
  onClose,
  onOpenEffects,
}: Props) {
  const { t } = useTranslation();
  const sections = listTextSections(facts);
  const active = sections.find(({ value }) => section === value) ?? sections[0]!;
  const hasText = sections.some(({ textKey }) => facts[textKey]?.trim());
  const fields = (
    <div className="cc-design-text">
      <div role="group" className="cc-design-tabs" aria-label={t("customCards.editor.text.title")}>
        {sections.map(({ value, textKey }) => (
          <button
            type="button"
            key={value}
            aria-pressed={active.value === value}
            onClick={() => onSelect(value)}
            data-error={getFactsProblem({ problems, field: textKey }) !== undefined || undefined}
          >
            {t(getTextSectionKey(value))}
            {facts[textKey]?.trim() ? <span aria-hidden="true" /> : null}
          </button>
        ))}
      </div>
      {sections.map(({ value, textKey }) => (
        <div key={value} hidden={value !== active.value}>
          <CardTextField
            section={value}
            text={facts[textKey] ?? ""}
            focusOnOpen={isSheet && value === active.value}
            problem={getFactsProblemMessage({ problem: getFactsProblem({ problems, field: textKey }), t })}
            onChange={(text) => onChange({ [textKey]: text })}
          />
        </div>
      ))}
      <p className="cc-section-note">{t("customCards.editor.text.howTo")}</p>
      {hasText ? (
        <button
          type="button"
          className="cc-design-review"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onOpenEffects}
        >
          {t("customCards.editor.design.review")}
          <Icons.ArrowRight size={15} />
        </button>
      ) : null}
    </div>
  );
  if (isSheet) {
    return (
      <SheetDialog
        title={t("customCards.editor.text.title")}
        onClose={onClose}
        footer={
          <Button icon={Icons.Check} onClick={onClose}>
            {t("customCards.editor.design.done")}
          </Button>
        }
      >
        {fields}
      </SheetDialog>
    );
  }
  return fields;
}
