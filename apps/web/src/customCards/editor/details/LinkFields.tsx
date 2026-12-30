import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { FormSection } from "@/customCards/editor/details/FormSection";
import { getFactsProblem } from "@/customCards/editor/details/getFactsProblem";
import { getFactsProblemMessage } from "@/customCards/editor/details/getFactsProblemMessage";
import { Stepper } from "@/customCards/editor/details/Stepper";
import { Field, Switch } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  facts: CustomCardFacts;
  isUnavailable: boolean;
  problems: readonly CustomCardFactsProblem[];
  onChange: (change: Partial<CustomCardFacts>) => void;
};

const LINK_DP_DEFAULT = 2000;
const NO_LINK = { linkDp: undefined, linkRequirementText: undefined, linkEffectText: undefined };
const REQUIREMENT_FORMS = [
  "[Link] [Appmon] trait: Cost 1",
  "[Link] [Appmon] in text: Cost 1",
  "[Link] [Agumon]: Cost 1",
  "[Link] Lv.4 or higher: Cost 1",
  "[Link] [Appmon]/[Cyborg] trait or [Agumon] in text: Cost 1",
].join(" · ");

export function LinkFields({ facts, isUnavailable, problems, onChange }: Props) {
  const { t } = useTranslation();
  const { linkDp, linkRequirementText = "" } = facts;
  const requirementHint = t("customCards.editor.details.linkRequirementHint", { forms: REQUIREMENT_FORMS });
  const requirementProblem = getFactsProblemMessage({
    problem: getFactsProblem({ problems, field: "linkRequirementText" }),
    t,
  });
  return (
    <FormSection title={t("customCards.editor.details.link")}>
      <Switch
        checked={linkDp !== undefined}
        disabled={isUnavailable}
        label={t("customCards.editor.details.isLink")}
        description={t(
          isUnavailable ? "customCards.editor.details.linkUnavailable" : "customCards.editor.details.isLinkHint",
        )}
        onChange={(isOn) =>
          onChange(isOn ? { linkDp: LINK_DP_DEFAULT, linkRequirementText: "", linkEffectText: "" } : NO_LINK)
        }
      />
      {linkDp !== undefined ? (
        <>
          <div className="cc-stat-fields">
            <Stepper
              label={t("customCards.editor.details.linkDp")}
              value={linkDp}
              min={customCardLimits.linkDpMin}
              max={customCardLimits.linkDpMax}
              step={customCardLimits.dpStep}
              onChange={(next) => onChange({ linkDp: next })}
            />
          </div>
          <Field
            label={t("customCards.editor.details.linkRequirement")}
            name="link-requirement"
            value={linkRequirementText}
            maxLength={customCardLimits.linkRequirementMaxLength}
            autoComplete="off"
            hint={requirementHint}
            error={requirementProblem && `${requirementProblem} ${requirementHint}`}
            onChange={(event) => onChange({ linkRequirementText: event.target.value })}
          />
        </>
      ) : null}
    </FormSection>
  );
}
