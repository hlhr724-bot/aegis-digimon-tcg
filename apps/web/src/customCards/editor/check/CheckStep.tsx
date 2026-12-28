import type { ReactNode } from "react";
import type { CardCheck } from "@/customCards/editor/check/CardCheck";
import { CheckState } from "@/customCards/editor/check/CheckState";
import type { EditorStep } from "@/customCards/editor/draft/EditorStep";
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
  return (
    <div className="cc-check">
      <h2 className="cc-step-title">{t("customCards.editor.step.check")}</h2>
      <ul aria-label={t("customCards.editor.check.list")}>
        {checks.map(({ titleKey, state, bodyKeys, counts = [], step }) => {
          const Icon = STATE_ICONS[state];
          const stateView = Object.values(CheckState).find(({ value }) => value === state) ?? CheckState.TODO;
          return (
            <li key={titleKey} data-state={state}>
              <Icon size={20} />
              <div>
                <h3>
                  {t(titleKey)} <small>{t(stateView.labelKey)}</small>
                </h3>
                {bodyKeys.map((key) => (
                  <p key={key}>{t(key)}</p>
                ))}
                {counts.map(({ labelKey, count }) => (
                  <p key={labelKey}>{t(labelKey, { count })}</p>
                ))}
              </div>
              {state === CheckState.DONE.value ? null : (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={t("customCards.editor.check.openNamed", { name: t(titleKey) })}
                  onClick={() => onOpenStep(step)}
                >
                  {t("customCards.editor.check.open")}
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
