import { findTranslationKey } from "@/i18n/findTranslationKey";
import type { Locale } from "@/i18n/locales";

type Params = { target: EventTarget | null; locale: Locale };

const CONTROL =
  'button, a, input, textarea, select, summary, [role="button"], [data-drop], [data-permanent-id], [data-instance-id], [data-hand-instance-id]';

export function describeClickTarget({ target, locale }: Params): string {
  if (!(target instanceof HTMLElement || target instanceof SVGElement)) {
    return "page";
  }
  const control = target.closest<HTMLElement>(CONTROL) ?? target;
  const { drop, id, permanentId, instanceId, handInstanceId } = control.dataset;
  const text = control.getAttribute("aria-label") ?? control.textContent ?? "";
  return [
    [control.localName, control.classList[0]].filter(Boolean).join("."),
    drop,
    id ?? permanentId ?? instanceId ?? handInstanceId,
    findTranslationKey({ text: text.trim(), locale }),
    control.matches(':disabled, [aria-disabled="true"]') && "disabled",
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/[^\w .:/-]/g, "_")
    .slice(0, 160);
}
