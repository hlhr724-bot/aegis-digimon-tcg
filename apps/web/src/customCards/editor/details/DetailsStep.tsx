import { useId, useMemo, useState } from "react";
import { customCardFieldsByKind } from "@aegis/shared/customCards/customCardFieldsByKind";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import { getDefaultAceOverflow } from "@aegis/shared/customCards/getDefaultAceOverflow";
import { hasPrintedCopyLimit } from "@aegis/shared/customCards/hasPrintedCopyLimit";
import { PackRarity } from "@aegis/shared/packOpening/PackRarity";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { SegmentedControl } from "@/customCards/components/SegmentedControl";
import { CardTextFields } from "@/customCards/editor/details/CardTextFields";
import { ColorField } from "@/customCards/editor/details/ColorField";
import { EvoCostRows } from "@/customCards/editor/details/EvoCostRows";
import { FormSection } from "@/customCards/editor/details/FormSection";
import { getFactsProblem } from "@/customCards/editor/details/getFactsProblem";
import { getFactsProblemMessage } from "@/customCards/editor/details/getFactsProblemMessage";
import { LinkFields } from "@/customCards/editor/details/LinkFields";
import { listOfficialTraits } from "@/customCards/editor/details/listOfficialTraits";
import { OptionSideFields } from "@/customCards/editor/details/OptionSideFields";
import { PasteCardDialog } from "@/customCards/editor/details/PasteCardDialog";
import { Stepper } from "@/customCards/editor/details/Stepper";
import { TraitListField } from "@/customCards/editor/details/TraitListField";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { keepOptionColors } from "@/customCards/editor/draft/keepOptionColors";
import { Button, Field, Switch } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/details.css";

type Props = {
  facts: CustomCardFacts;
  printedFacts: CustomCardFacts;
  displayId: string;
  isNumberAssigned: boolean;
  problems: readonly CustomCardFactsProblem[];
  onChange: (change: Partial<CustomCardFacts>) => void;
};

const KINDS = [CardKind.Digimon, CardKind.DigiEgg, CardKind.Tamer, CardKind.Option] as const;

export function DetailsStep({ facts, printedFacts, displayId, isNumberAssigned, problems, onChange }: Props) {
  const { t } = useTranslation();
  const formSuggestionsId = useId();
  const [isPasting, setIsPasting] = useState(false);
  const official = useMemo(listOfficialTraits, []);
  const fields = customCardFieldsByKind[facts.kind];
  const { level, playCost = 0, dp = 0, overflowMemory } = printedFacts;
  const isDigiEgg = facts.kind === CardKind.DigiEgg;
  const levelMin = isDigiEgg ? customCardLimits.digiEggLevel : customCardLimits.digimonLevelMin;
  const isDual = isDualDraft(facts);
  const copyLimits = { limit: customCardLimits.copiesPerDeck, raised: customCardLimits.copiesPerDeckRaised };
  const hasCopyRule = hasPrintedCopyLimit(facts.effectText);
  const getMessage = (field: keyof CustomCardFacts) =>
    getFactsProblemMessage({ problem: getFactsProblem({ problems, field }), t });

  function getLevelChange(next: number | undefined): Partial<CustomCardFacts> {
    const hasDefaultOverflow = facts.overflowMemory === getDefaultAceOverflow(level);
    return { level: next, ...(hasDefaultOverflow && { overflowMemory: getDefaultAceOverflow(next) }) };
  }

  function changeKind(kind: CardKind) {
    const needsLevel = !fields.includes("level") && facts.level === undefined;
    onChange({ kind, ...(needsLevel && getLevelChange(customCardLimits.digimonLevelMin)) });
  }

  return (
    <div className="cc-details">
      <Button variant="secondary" size="sm" className="cc-paste-action" onClick={() => setIsPasting(true)}>
        {t("customCards.editor.paste.title")}
      </Button>
      {isPasting ? (
        <PasteCardDialog
          facts={facts}
          onClose={() => setIsPasting(false)}
          onApply={(change) => {
            onChange(change);
            setIsPasting(false);
          }}
        />
      ) : null}
      <FormSection title={t("customCards.editor.details.kindTitle")}>
        <div className="aegis-field cc-kind-field">
          <span className="aegis-field__label">{t("customCards.editor.details.kind")}</span>
          <SegmentedControl
            label={t("customCards.editor.details.kind")}
            options={KINDS.map((kind) => ({ value: kind, label: t(`library.kind.${kind}`) }))}
            value={facts.kind}
            onChange={changeKind}
          />
        </div>
        <ColorField
          label={t("customCards.editor.details.colors")}
          hint={t("customCards.editor.details.colorsHint", { limit: customCardLimits.colorsMax })}
          colors={facts.colors}
          maxColors={customCardLimits.colorsMax}
          problem={getMessage("colors")}
          onChange={(colors) =>
            onChange({
              colors,
              ...(facts.optionColors && {
                optionColors: keepOptionColors({ colors, optionColors: facts.optionColors }),
              }),
            })
          }
        />
      </FormSection>
      <FormSection title={t("customCards.editor.details.nameTitle")}>
        <div className="cc-name-fields">
          <Field
            label={t("customCards.editor.details.name")}
            name="card-name"
            value={facts.name}
            maxLength={customCardLimits.cardNameMaxLength}
            autoComplete="off"
            error={getMessage("name")}
            onChange={(event) => onChange({ name: event.target.value })}
          />
          <Field
            className="cc-number-field"
            label={t("customCards.editor.details.number")}
            value={displayId}
            readOnly
            hint={t(
              isNumberAssigned ? "customCards.editor.details.numberHint" : "customCards.editor.details.numberNewHint",
            )}
          />
          <label className="aegis-field">
            <span className="aegis-field__label">{t("customCards.editor.details.rarity")}</span>
            <select
              className="aegis-field__control"
              value={facts.rarity ?? ""}
              onChange={(event) =>
                onChange({
                  rarity: Object.values(PackRarity).find(({ value }) => value === event.target.value)?.value,
                })
              }
            >
              <option value="">{t("customCards.editor.details.noRarity")}</option>
              {Object.values(PackRarity).map(({ value }) => (
                <option key={value} value={value}>
                  {t(`customCards.editor.rarity.${value}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </FormSection>
      <FormSection title={t("customCards.editor.details.stats")}>
        <div className="cc-stat-fields">
          {level !== undefined ? (
            <Stepper
              label={t("customCards.editor.details.level")}
              value={level}
              min={levelMin}
              max={isDigiEgg ? customCardLimits.digiEggLevel : customCardLimits.digimonLevelMax}
              readOnly={isDigiEgg}
              onChange={(next) => onChange(getLevelChange(next))}
            />
          ) : null}
          {fields.includes("playCost") ? (
            <Stepper
              label={t(isDual ? "library.rowUseCost" : "customCards.editor.details.playCost")}
              value={playCost}
              min={0}
              max={customCardLimits.playCostMax}
              onChange={(next) => onChange({ playCost: next })}
            />
          ) : null}
          {fields.includes("dp") ? (
            <Stepper
              label={t("customCards.editor.details.dp")}
              value={dp}
              min={0}
              max={customCardLimits.dpMax}
              step={customCardLimits.dpStep}
              onChange={(next) => onChange({ dp: next })}
            />
          ) : null}
          {overflowMemory !== undefined ? (
            <Stepper
              label={t("customCards.editor.details.overflow")}
              value={overflowMemory}
              min={customCardLimits.aceOverflowMin}
              max={customCardLimits.aceOverflowMax}
              onChange={(next) => onChange({ overflowMemory: next })}
            />
          ) : null}
        </div>
        {fields.includes("level") ? (
          <Switch
            checked={level === undefined}
            label={t("customCards.editor.details.noLevel")}
            description={t("customCards.editor.details.noLevelHint")}
            onChange={(isOn) => onChange(getLevelChange(isOn ? undefined : levelMin))}
          />
        ) : null}
        {fields.includes("overflowMemory") ? (
          <Switch
            checked={overflowMemory !== undefined}
            disabled={isDual}
            label={t("customCards.editor.details.ace")}
            description={
              isDual
                ? t("customCards.editor.details.aceUnavailable")
                : t("customCards.editor.details.aceHint", { overflow: overflowMemory ?? getDefaultAceOverflow(level) })
            }
            onChange={(isOn) => onChange({ overflowMemory: isOn ? getDefaultAceOverflow(level) : undefined })}
          />
        ) : null}
        <Switch
          checked={hasCopyRule || facts.maxCountInDeck !== undefined}
          disabled={hasCopyRule}
          label={t("customCards.editor.details.raisedCopyLimit", copyLimits)}
          description={t("customCards.editor.details.raisedCopyLimitHint", copyLimits)}
          onChange={(isOn) => onChange({ maxCountInDeck: isOn ? customCardLimits.copiesPerDeckRaised : undefined })}
        />
      </FormSection>
      {fields.includes("evoCosts") && level !== undefined ? (
        <FormSection title={t("customCards.editor.evo.title")}>
          <EvoCostRows
            costs={facts.evoCosts}
            newCost={{
              color: facts.colors[facts.evoCosts.length] ?? facts.colors[0] ?? CardColor.Red,
              level: Math.max(customCardLimits.evoLevelMin, level - 1),
              memoryCost: 2,
            }}
            problems={problems}
            onChange={(evoCosts) => onChange({ evoCosts })}
          />
        </FormSection>
      ) : null}
      <FormSection title={t("customCards.editor.traits.title")}>
        <div className="cc-trait-fields">
          {fields.includes("form") ? (
            <div>
              <Field
                label={t("customCards.editor.traits.form")}
                value={facts.form ?? ""}
                list={formSuggestionsId}
                maxLength={customCardLimits.traitMaxLength}
                autoComplete="off"
                error={getMessage("form")}
                onChange={(event) => onChange({ form: event.target.value })}
              />
              <datalist id={formSuggestionsId}>
                {official.forms.map((form) => (
                  <option key={form} value={form} />
                ))}
              </datalist>
            </div>
          ) : null}
          {fields.includes("secondForm") ? (
            <Field
              label={t("customCards.editor.traits.secondForm")}
              value={facts.secondForm ?? ""}
              list={formSuggestionsId}
              maxLength={customCardLimits.traitMaxLength}
              autoComplete="off"
              error={getMessage("secondForm")}
              onChange={(event) => onChange({ secondForm: event.target.value })}
            />
          ) : null}
          {fields.includes("attributes") ? (
            <TraitListField
              label={t("customCards.editor.traits.attributes")}
              traits={facts.attributes}
              suggestions={official.attributes}
              maxTraits={customCardLimits.attributesMax}
              problem={getMessage("attributes")}
              onChange={(attributes) => onChange({ attributes })}
            />
          ) : null}
          <TraitListField
            label={t("customCards.editor.traits.types")}
            traits={facts.types}
            suggestions={official.types}
            maxTraits={customCardLimits.typesMax}
            problem={getMessage("types")}
            onChange={(types) => onChange({ types })}
          />
        </div>
      </FormSection>
      {fields.includes("optionName") ? (
        <OptionSideFields facts={facts} problems={problems} onChange={onChange} />
      ) : null}
      {fields.includes("linkDp") ? (
        <LinkFields
          facts={printedFacts}
          isUnavailable={isDual || overflowMemory !== undefined}
          problems={problems}
          onChange={onChange}
        />
      ) : null}
      <FormSection title={t("customCards.editor.text.title")}>
        <p className="cc-section-note">{t("customCards.editor.text.note")}</p>
        <CardTextFields facts={printedFacts} problems={problems} onChange={onChange} />
      </FormSection>
    </div>
  );
}
