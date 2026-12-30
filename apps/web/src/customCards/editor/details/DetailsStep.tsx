import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { getDefaultAceOverflow } from "@aegis/shared/customCards/getDefaultAceOverflow";
import { hasPrintedCopyLimit } from "@aegis/shared/customCards/hasPrintedCopyLimit";
import { PackRarity } from "@aegis/shared/packOpening/PackRarity";
import { CardKind } from "@aegis/shared/schema/enums";
import { SegmentedControl } from "@/customCards/components/SegmentedControl";
import { CardEffectEditor } from "@/customCards/editor/details/CardEffectEditor";
import { ColorField } from "@/customCards/editor/details/ColorField";
import { EditableCard } from "@/customCards/editor/details/EditableCard";
import { EvoCostRows } from "@/customCards/editor/details/EvoCostRows";
import { getFactsProblem } from "@/customCards/editor/details/getFactsProblem";
import { getFactsProblemMessage } from "@/customCards/editor/details/getFactsProblemMessage";
import { LinkFields } from "@/customCards/editor/details/LinkFields";
import { listOfficialTraits } from "@/customCards/editor/details/listOfficialTraits";
import { OptionSideFields } from "@/customCards/editor/details/OptionSideFields";
import { PasteCardDialog } from "@/customCards/editor/details/PasteCardDialog";
import { Stepper } from "@/customCards/editor/details/Stepper";
import { TraitListField } from "@/customCards/editor/details/TraitListField";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { isTokenDraft } from "@/customCards/editor/draft/isTokenDraft";
import { keepOptionColors } from "@/customCards/editor/draft/keepOptionColors";
import { listDraftFields } from "@/customCards/editor/draft/listDraftFields";
import type { PreviewedCard } from "@/customCards/editor/preview/PreviewedCard";
import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { groupEvoCosts } from "@/customCards/face/groupEvoCosts";
import { Icons } from "@/design/icons";
import { Button, Field, Switch } from "@/design/primitives";
import { useMediaQuery } from "@/design/useMediaQuery";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/details.css";

type Props = {
  facts: CustomCardFacts;
  card: PreviewedCard;
  onOverflowsChange: (overflows: CustomCardTextBlock[]) => void;
  onOpenArt: () => void;
  onOpenInheritedArt?: () => void;
  onOpenEffects: () => void;
  onOpenPreview: () => void;
  textSection: CustomTextSection;
  onSelectSection: (section: CustomTextSection) => void;
  displayId: string;
  cardNumber: number;
  isNumberTaken: boolean;
  onNumberChange: (cardNumber: number) => void;
  problems: readonly CustomCardFactsProblem[];
  onChange: (change: Partial<CustomCardFacts>) => void;
};

const KINDS = [CardKind.Digimon, CardKind.DigiEgg, CardKind.Tamer, CardKind.Option] as const;

export function DetailsStep({
  facts,
  card,
  displayId,
  cardNumber,
  isNumberTaken,
  onNumberChange,
  problems,
  onChange,
  onOverflowsChange,
  onOpenPreview,
  onOpenArt,
  onOpenInheritedArt,
  onOpenEffects,
  textSection,
  onSelectSection,
}: Props) {
  const printedFacts = card.facts;
  const kindRef = useRef<HTMLDivElement>(null);
  const effectRef = useRef<HTMLDivElement>(null);
  const evolutionRef = useRef<HTMLDetailsElement>(null);
  const specialRef = useRef<HTMLDetailsElement>(null);
  const traitsRef = useRef<HTMLDetailsElement>(null);
  const [isEditingEffect, setIsEditingEffect] = useState(false);
  const compact = useMediaQuery("(width < 840px)");
  useLayoutEffect(() => {
    if (isEditingEffect && !compact) {
      effectRef.current?.querySelector<HTMLTextAreaElement>("div:not([hidden]) > .cc-text-field textarea")?.focus();
      setIsEditingEffect(false);
    }
  }, [isEditingEffect, compact, textSection]);
  const { t } = useTranslation();
  const formSuggestionsId = useId();
  const [isPasting, setIsPasting] = useState(false);
  const official = useMemo(listOfficialTraits, []);
  const fields = listDraftFields(facts);
  const isToken = isTokenDraft(facts);
  const { level, playCost, dp = 0, overflowMemory } = printedFacts;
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

  function changeToken(isOn: boolean) {
    onChange(
      isOn
        ? { isToken: true, level: undefined, playCost: undefined }
        : { isToken: undefined, ...(level === undefined && getLevelChange(levelMin)) },
    );
  }

  function openGroup(group: HTMLDetailsElement | null) {
    if (group) {
      group.open = true;
      group.scrollIntoView?.({ block: "nearest" });
      group.querySelector<HTMLElement>("input:not([readonly]),select,button:not(:disabled)")?.focus();
    }
  }

  const canEvolve = fields.includes("evoCosts") && level !== undefined;
  const specialKinds = [
    overflowMemory !== undefined && t("customCards.editor.details.ace"),
    isDual && t("customCards.editor.details.optionSide"),
    printedFacts.linkDp !== undefined && t("customCards.editor.details.link"),
  ].filter(Boolean);
  const traitText = [printedFacts.form, printedFacts.secondForm, ...printedFacts.attributes, ...printedFacts.types]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="cc-details">
      <EditableCard
        card={card}
        nameProblem={getMessage("name")}
        onNameChange={(name) => onChange({ name })}
        creatorProblem={getMessage("creatorName")}
        onCreatorChange={(creatorName) => onChange({ creatorName: creatorName || undefined })}
        onOverflowsChange={onOverflowsChange}
        onOpenPreview={onOpenPreview}
        onOpenArt={onOpenArt}
        onOpenInheritedArt={onOpenInheritedArt}
        onOpenKind={() => kindRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()}
        onOpenSpecial={() => openGroup(specialRef.current)}
        onOpenTraits={() => openGroup(traitsRef.current)}
        onOpenEvolution={canEvolve ? () => openGroup(evolutionRef.current) : undefined}
        onOpenEffect={(section) => {
          onSelectSection(section);
          setIsEditingEffect(true);
        }}
        level={
          level !== undefined ? (
            <Stepper
              label={t("customCards.editor.details.level")}
              value={level}
              min={levelMin}
              max={isDigiEgg ? customCardLimits.digiEggLevel : customCardLimits.digimonLevelMax}
              readOnly={isDigiEgg}
              onChange={(next) => onChange(getLevelChange(next))}
            />
          ) : null
        }
        cost={
          playCost !== undefined ? (
            <Stepper
              label={t(isDual ? "library.rowUseCost" : "customCards.editor.details.playCost")}
              value={playCost}
              min={0}
              max={customCardLimits.playCostMax}
              onChange={(next) => onChange({ playCost: next })}
            />
          ) : null
        }
        dp={
          fields.includes("dp") ? (
            <Stepper
              label={t("customCards.editor.details.dp")}
              value={dp}
              min={0}
              max={customCardLimits.dpMax}
              step={customCardLimits.dpStep}
              onChange={(next) => onChange({ dp: next })}
            />
          ) : null
        }
        colors={
          <ColorField
            swatches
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
        }
      />
      <div className="cc-design-panel">
        <div className="cc-design-primary">
          <div className="cc-design-header">
            <h2>{t("customCards.editor.details.kind")}</h2>
            <Button
              variant="ghost"
              icon={Icons.Copy}
              size="sm"
              className="cc-paste-action"
              onClick={() => setIsPasting(true)}
            >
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
          </div>
          <div ref={kindRef} className="aegis-field cc-kind-field">
            <SegmentedControl
              label={t("customCards.editor.details.kind")}
              options={KINDS.map((kind) => ({ value: kind, label: t(`library.kind.${kind}`) }))}
              value={facts.kind}
              onChange={changeKind}
            />
          </div>
          {facts.kind === CardKind.Digimon ? (
            <Switch
              checked={isToken}
              label={t("customCards.editor.details.token")}
              description={t("customCards.editor.details.tokenHint")}
              onChange={changeToken}
            />
          ) : null}

          <div ref={effectRef}>
            <CardEffectEditor
              facts={printedFacts}
              problems={problems}
              section={textSection}
              onChange={onChange}
              onSelect={onSelectSection}
              onOpenEffects={onOpenEffects}
              isSheet={isEditingEffect && compact}
              onClose={() => setIsEditingEffect(false)}
            />
          </div>
        </div>
        {canEvolve ? (
          <details ref={evolutionRef}>
            <summary>
              <Icons.ArrowUp size={18} />
              {t("customCards.editor.evo.title")}
              <small>
                {groupEvoCosts(facts.evoCosts)
                  .map((group) => `Lv.${group.level}`)
                  .join(" · ")}
              </small>
              <Icons.ChevronDown size={18} />
            </summary>
            <div className="cc-design-fold">
              <EvoCostRows
                costs={facts.evoCosts}
                colors={facts.colors}
                level={Math.max(customCardLimits.evoLevelMin, level - 1)}
                problems={problems}
                onChange={(evoCosts) => onChange({ evoCosts })}
              />
            </div>
          </details>
        ) : null}
        <details ref={traitsRef}>
          <summary>
            <Icons.List size={18} />
            {t("customCards.editor.traits.title")}
            <small>{traitText}</small>
            <Icons.ChevronDown size={18} />
          </summary>
          <div className="cc-design-fold">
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
          </div>
        </details>
        <details ref={specialRef}>
          <summary>
            <Icons.Settings size={18} />
            {t("customCards.editor.design.advanced")}
            <small>{specialKinds.join(" · ")}</small>
            <Icons.ChevronDown size={18} />
          </summary>
          <div className="cc-design-fold">
            <div className="cc-name-fields">
              <div className="aegis-field cc-number-field">
                <Stepper
                  label={t("customCards.editor.details.number")}
                  value={cardNumber}
                  min={1}
                  max={customCardLimits.cardNumberMax}
                  onChange={onNumberChange}
                />
                <span
                  className={`aegis-field__message${isNumberTaken ? " cc-field-problem" : ""}`}
                  data-error={isNumberTaken || undefined}
                  role={isNumberTaken ? "alert" : undefined}
                >
                  {isNumberTaken
                    ? t("customCards.error.cardNumberTaken")
                    : t("customCards.editor.details.numberHint", { card: displayId })}
                </span>
              </div>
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
            {overflowMemory !== undefined ? (
              <Stepper
                label={t("customCards.editor.details.overflow")}
                value={overflowMemory}
                min={customCardLimits.aceOverflowMin}
                max={customCardLimits.aceOverflowMax}
                onChange={(next) => onChange({ overflowMemory: next })}
              />
            ) : null}
            {fields.includes("level") ? (
              <Switch
                checked={level === undefined}
                label={t("customCards.editor.details.noLevel")}
                description={t("customCards.editor.details.noLevelHint")}
                onChange={(isOn) => onChange(getLevelChange(isOn ? undefined : levelMin))}
              />
            ) : null}
            {isToken ? (
              <Switch
                checked={playCost === undefined}
                label={t("customCards.editor.details.noPlayCost")}
                onChange={(isOn) => onChange({ playCost: isOn ? undefined : 0 })}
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
                    : t("customCards.editor.details.aceHint", {
                        overflow: overflowMemory ?? getDefaultAceOverflow(level),
                      })
                }
                onChange={(isOn) => onChange({ overflowMemory: isOn ? getDefaultAceOverflow(level) : undefined })}
              />
            ) : null}
            {isToken ? null : (
              <Switch
                checked={hasCopyRule || facts.maxCountInDeck !== undefined}
                disabled={hasCopyRule}
                label={t("customCards.editor.details.raisedCopyLimit", copyLimits)}
                description={t("customCards.editor.details.raisedCopyLimitHint", copyLimits)}
                onChange={(isOn) =>
                  onChange({ maxCountInDeck: isOn ? customCardLimits.copiesPerDeckRaised : undefined })
                }
              />
            )}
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
          </div>
        </details>
      </div>
    </div>
  );
}
