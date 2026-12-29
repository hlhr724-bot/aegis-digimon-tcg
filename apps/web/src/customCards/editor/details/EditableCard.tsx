import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CardKind } from "@aegis/shared/schema/enums";
import { FieldProblem } from "@/customCards/editor/details/FieldProblem";
import { getTextSectionKey } from "@/customCards/editor/effects/getTextSectionKey";
import type { PreviewedCard } from "@/customCards/editor/preview/PreviewedCard";
import { CustomCardFacePreview } from "@/customCards/face/CustomCardFacePreview";
import { customCardTemplateMetrics } from "@/customCards/face/customCardTemplateMetrics";
import type { CustomCardTextBlock } from "@/customCards/face/CustomCardTextBlock";
import { getCardSignature } from "@/customCards/face/getCardSignature";
import { getCustomCardTemplateShape } from "@/customCards/face/getCustomCardTemplateShape";
import { Icons } from "@/design/icons";
import { IconButton } from "@/design/primitives";
import { paletteFor } from "@/design/theme";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/details/editableCard.css";

type Props = {
  card: PreviewedCard;
  nameProblem?: string;
  creatorProblem?: string;
  level: ReactNode;
  cost: ReactNode;
  dp: ReactNode;
  colors: ReactNode;
  onNameChange: (name: string) => void;
  onCreatorChange: (name: string) => void;
  onOverflowsChange: (overflows: CustomCardTextBlock[]) => void;
  onOpenEffect: (section: CustomTextSection) => void;
  onOpenPreview: () => void;
  onOpenArt: () => void;
  onOpenEvolution?: () => void;
  onOpenKind: () => void;
  onOpenSpecial: () => void;
  onOpenTraits: () => void;
};

const { EFFECT, INHERITED, SECURITY, LINK, OPTION } = CustomTextSection;

function getFootSections({ facts }: PreviewedCard) {
  if (facts.optionName !== undefined) {
    return [OPTION];
  }
  if (facts.linkDp !== undefined) {
    return [LINK];
  }
  if (facts.overflowMemory !== undefined) {
    return [INHERITED];
  }
  const filled = [INHERITED, SECURITY].filter(({ textKey }) => facts[textKey]?.trim());
  if (filled.length) {
    return filled;
  }
  return [facts.kind === CardKind.Option || facts.kind === CardKind.Tamer ? SECURITY : INHERITED];
}

export function EditableCard({
  card,
  nameProblem,
  creatorProblem,
  level,
  cost,
  dp,
  colors,
  onNameChange,
  onCreatorChange,
  onOverflowsChange,
  onOpenEffect,
  onOpenPreview,
  onOpenArt,
  onOpenEvolution,
  onOpenKind,
  onOpenSpecial,
  onOpenTraits,
}: Props) {
  const { t } = useTranslation();
  const errorId = useId();
  const creatorErrorId = useId();
  const [effectTop, setEffectTop] = useState<number>();
  const { facts, artMode } = card;
  const full = artMode === CustomCardArtMode.FULL.value;
  const { shapes, height } = customCardTemplateMetrics;
  const layout = shapes[getCustomCardTemplateShape(facts)];
  const mainBottom = layout.effectBottom / height;
  const mainTop = Math.min(mainBottom - 0.11, effectTop ?? mainBottom);
  const name = t("customCards.editor.details.name");
  const creatorLabel = t("customCards.editor.details.creatorName");
  const signature = getCardSignature(facts.creatorName);
  const art = t("customCards.editor.art.title");
  const hasEvolution = facts.evoCosts.length > 0;
  const hasArt = artMode !== CustomCardArtMode.NONE.value;
  const variables = {
    "--cc-frame-color": paletteFor(facts.colors).base,
    "--cc-credit-height": signature.height + "cqi",
    "--cc-name-y": (layout.bandCenterY / height) * 100 + "%",
    "--cc-traits-y": (layout.traitsTop / height) * 100 + "%",
    "--cc-effect-y": mainTop * 100 + "%",
    "--cc-effect-end": mainBottom * 100 + "%",
    "--cc-foot-y": (layout.footTop / height) * 100 + "%",
    "--cc-foot-h": (Math.min(layout.footHeight, height - layout.footTop) / height) * 100 + "%",
  } as CSSProperties;

  function renderEffect(section: (typeof CustomTextSection)[keyof typeof CustomTextSection]) {
    const { value, textKey } = section;
    const label = t(getTextSectionKey(value));
    const isEmpty = !facts[textKey]?.trim();
    return (
      <button
        key={value}
        type="button"
        className="cc-face-action cc-face-effect"
        data-empty={isEmpty || undefined}
        aria-label={t("customCards.editor.design.edit", { field: label })}
        title={label}
        onClick={() => onOpenEffect(value)}
      >
        {isEmpty ? (
          <span>
            <Icons.Plus size={15} />
            {label}
          </span>
        ) : (
          <span className="cc-edit-dot">
            <Icons.Pencil size={12} />
          </span>
        )}
      </button>
    );
  }

  return (
    <section className="cc-design" style={variables} aria-label={t("customCards.editor.preview.title")}>
      <div className="cc-design-toolbar">
        <span>
          <Icons.Pencil size={15} />
          {t(full ? "customCards.editor.art.full" : "customCards.editor.design.hint")}
        </span>
        <IconButton label={t("customCards.editor.preview.open")} variant="ghost" size="sm" onClick={onOpenPreview}>
          <Icons.Maximize size={17} />
        </IconButton>
      </div>
      <div
        className="cc-interactive-card"
        data-full={full || undefined}
        data-dual={facts.optionName !== undefined || undefined}
      >
        <CustomCardFacePreview {...card} onOverflowsChange={onOverflowsChange} onEffectTopChange={setEffectTop} />
        <label className="cc-face-credit" title={t("customCards.editor.design.edit", { field: creatorLabel })}>
          <span>{creatorLabel}</span>
          <input
            aria-label={creatorLabel}
            name="card-creator"
            autoComplete="off"
            maxLength={customCardLimits.creatorNameMaxLength}
            value={facts.creatorName ?? ""}
            aria-invalid={creatorProblem ? true : undefined}
            aria-describedby={creatorProblem ? creatorErrorId : undefined}
            placeholder="CUSTOM"
            onChange={(event) => onCreatorChange(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "Escape") {
                event.currentTarget.blur();
              }
            }}
          />
        </label>
        {full ? null : (
          <>
            <button
              type="button"
              className="cc-face-action cc-face-kind"
              title={t("customCards.editor.details.kind")}
              aria-label={t("customCards.editor.design.edit", { field: t("customCards.editor.details.kind") })}
              onClick={onOpenKind}
            />
            {onOpenEvolution ? (
              <button
                className="cc-face-action cc-face-evo"
                data-filled={hasEvolution || undefined}
                type="button"
                title={t("customCards.editor.evo.title")}
                aria-label={t("customCards.editor.design.edit", { field: t("customCards.editor.evo.title") })}
                onClick={onOpenEvolution}
              >
                {hasEvolution ? (
                  <span className="cc-edit-dot">
                    <Icons.Pencil size={12} />
                  </span>
                ) : (
                  <>
                    <Icons.Plus size={14} />
                    {t("game.fate.digivolve")}
                  </>
                )}
              </button>
            ) : null}
            <button
              className="cc-face-action cc-face-art"
              type="button"
              aria-label={t("customCards.editor.design.edit", { field: art })}
              title={art}
              onClick={onOpenArt}
            >
              <span>
                <Icons.Upload size={15} />
                {hasArt ? t("customCards.editor.step.art") : t("customCards.editor.art.add")}
              </span>
            </button>
            <div className="cc-face-main">{renderEffect(EFFECT)}</div>
            {layout.footHeight > 0 ? (
              <div className="cc-face-foot">{getFootSections(card).map(renderEffect)}</div>
            ) : null}
            {facts.form || facts.secondForm || facts.attributes.length || facts.types.length ? (
              <button
                type="button"
                className="cc-face-action cc-face-traits"
                title={t("customCards.editor.traits.title")}
                aria-label={t("customCards.editor.design.edit", { field: t("customCards.editor.traits.title") })}
                onClick={onOpenTraits}
              />
            ) : null}
            <button
              type="button"
              className="cc-face-action cc-face-rarity"
              title={t("customCards.editor.details.rarity")}
              aria-label={t("customCards.editor.design.edit", { field: t("customCards.editor.details.rarity") })}
              onClick={onOpenSpecial}
            />
          </>
        )}
        <div className="cc-face-fields">
          <div className="cc-face-name">
            <input
              aria-label={name}
              name="card-name"
              autoComplete="off"
              maxLength={customCardLimits.cardNameMaxLength}
              value={facts.name}
              aria-invalid={nameProblem ? true : undefined}
              aria-describedby={nameProblem ? errorId : undefined}
              placeholder={name}
              onChange={(event) => onNameChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.currentTarget.blur();
                }
              }}
            />
            <span className="cc-edit-dot">
              <Icons.Pencil size={12} />
            </span>
          </div>
          {cost ? (
            <div className="cc-face-stat cc-face-cost">
              {cost}
              <span className="cc-edit-dot">
                <Icons.Pencil size={12} />
              </span>
            </div>
          ) : null}
          {dp ? (
            <div className="cc-face-stat cc-face-dp">
              {dp}
              <span className="cc-edit-dot">
                <Icons.Pencil size={12} />
              </span>
            </div>
          ) : null}
          {level ? (
            <div className="cc-face-stat cc-face-level">
              {level}
              {facts.kind === CardKind.DigiEgg ? null : (
                <span className="cc-edit-dot">
                  <Icons.Pencil size={12} />
                </span>
              )}
            </div>
          ) : null}
        </div>
      </div>
      <FieldProblem id={errorId} message={nameProblem} />
      <FieldProblem id={creatorErrorId} message={creatorProblem} />
      {colors}
    </section>
  );
}
