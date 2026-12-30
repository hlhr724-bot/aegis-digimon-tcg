import type { ReactNode } from "react";
import type { CardCheck } from "@/customCards/editor/check/CardCheck";
import { CheckState } from "@/customCards/editor/check/CheckState";
import { EditorStep } from "@/customCards/editor/draft/EditorStep";
import { Icons, type IconComponent } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/editor/check/check.css";

type Props = { checks: readonly CardCheck[]; onOpenStep: (step: EditorStep) => void; children: ReactNode };

const STATE_ICONS: Record<CheckState, IconComponent> = {
  done: Icons.CircleCheck,
  todo: Icons.Clock,
  problem: Icons.CircleAlert,
};

export function CheckStep({ checks, onOpenStep, children }: Props) {
  const { t } = useTranslation();
  const done = checks.filter(({ state }) => state === CheckState.DONE.value);
  const pending = checks.filter(({ state }) => state !== CheckState.DONE.value);
  const ready = !pending.length;
  return (
    <div className="cc-check">
      <header>
        <h2 className="cc-step-title">
          {t(ready ? "customCards.editor.check.ready" : "customCards.editor.check.review")}
        </h2>
        <span data-ready={ready || undefined}>
          {done.length}/{checks.length}
        </span>
      </header>
      <ul aria-label={t("customCards.editor.check.list")}>
        {[...pending, ...done].map(({ titleKey, state, bodyKeys, counts = [], step }) => {
          const Icon = STATE_ICONS[state];
          const complete = state === CheckState.DONE.value;
          const stateView = Object.values(CheckState).find(({ value }) => value === state) ?? CheckState.TODO;
          return (
            <li key={titleKey} data-state={state}>
              <Icon size={18} />
              <div>
                <h3>
                  {t(titleKey)} <span className="aegis-sr-only">{t(stateView.labelKey)}</span>
                </h3>
                {bodyKeys.map((key) => (
                  <p
                    key={key}
                    className={complete && titleKey !== "customCards.editor.check.art" ? "aegis-sr-only" : undefined}
                  >
                    {t(key)}
                  </p>
                ))}
                {counts.map(({ labelKey, count }) => (
                  <p key={labelKey}>{t(labelKey, { count })}</p>
                ))}
              </div>
              {complete ? null : (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={t("customCards.editor.check.openNamed", { name: t(titleKey) })}
                  onClick={() => onOpenStep(step)}
                >
                  {t(
                    step === EditorStep.EFFECTS.value
                      ? "customCards.editor.design.review"
                      : "customCards.editor.check.open",
                  )}
                  <Icons.ArrowRight size={14} />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="cc-check-actions">{children}</div>
    </div>
  );
}
