import { PRINTED_TIMING_LABELS } from "@aegis/shared/effects/printedClauses";
import type { ClauseTemplate, ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { getKeywordReminderKey } from "#api/customCards/suggestion/getKeywordReminderKey";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";

type Params = { text: string; reminders: ReadonlySet<string> };

const timingLabels = new Set(Object.values(PRINTED_TIMING_LABELS).map((label) => label.toLowerCase()));
const fixedLabel =
  /^(?:(?:once|twice) per turn|digivolve|dna digivol\w+|app fusion|burst digivolve|link|(?:digixros|assembly).*)$/;

export function readClauseTemplate({ text, reminders }: Params): ClauseTemplate {
  const values: ClauseValue[] = [];
  const template = removeReminders({ text: normalizeClauseText(text), reminders })
    .replace(/\[([^\]]*)\]|\d+/g, (token, name: string | undefined) => {
      if (name === undefined) {
        values.push(Number(token));
        return "#";
      }
      const label = name.trim().toLowerCase();
      if (timingLabels.has(label) || fixedLabel.test(label)) {
        return `[${label}]`;
      }
      values.push(name.trim());
      return "[*]";
    })
    .toLowerCase()
    .replace(/\s*([<>[\].,:;()・])\s*/g, "$1")
    .replace(/\.$/, "")
    .trim();
  return { template, values };
}

function removeReminders({ text, reminders }: Params): string {
  const keywords = text.match(/<[^<>]*>/g) ?? [];
  return text.replace(/\([^()]+\)/g, (reminder) =>
    keywords.some((keyword) => reminders.has(getKeywordReminderKey({ keyword, reminder }))) ? "" : reminder,
  );
}
