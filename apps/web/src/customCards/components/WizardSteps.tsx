import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/wizardSteps.css";

type WizardStep<Value extends string> = { value: Value; label: string; hasProblem?: boolean; isDone?: boolean };

type Props<Value extends string> = {
  label: string;
  steps: readonly WizardStep<Value>[];
  value: Value;
  onChange: (value: Value) => void;
};

function getStepMark<Value extends string>({ step, index }: { step: WizardStep<Value>; index: number }) {
  if (step.hasProblem) {
    return "!";
  }
  return step.isDone ? <Icons.Check size={13} /> : index + 1;
}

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
              aria-description={step.isDone ? t("customCards.editor.check.done") : undefined}
              data-done={step.isDone || undefined}
              data-problem={step.hasProblem || undefined}
              onClick={() => onChange(step.value)}
            >
              <i aria-hidden="true">{getStepMark({ step, index })}</i>
              <span>{step.label}</span>
              {step.hasProblem ? <span className="aegis-sr-only">{t("customCards.wizard.hasProblem")}</span> : null}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
