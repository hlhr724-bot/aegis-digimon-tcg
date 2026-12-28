import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/wizardSteps.css";

type WizardStep<Value extends string> = { value: Value; label: string; hasProblem?: boolean };

type Props<Value extends string> = {
  label: string;
  steps: readonly WizardStep<Value>[];
  value: Value;
  onChange: (value: Value) => void;
};

export function WizardSteps<Value extends string>({ label, steps, value, onChange }: Props<Value>) {
  const { t } = useTranslation();
  return (
    <nav className="cc-wizard-steps" aria-label={label}>
      <ol>
        {steps.map((step, index) => (
          <li key={step.value}>
            <button
              type="button"
              aria-current={step.value === value ? "step" : undefined}
              data-problem={step.hasProblem || undefined}
              onClick={() => onChange(step.value)}
            >
              <i aria-hidden="true">{step.hasProblem ? "!" : index + 1}</i>
              <span>{step.label}</span>
              {step.hasProblem ? <span className="aegis-sr-only">{t("customCards.wizard.hasProblem")}</span> : null}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
