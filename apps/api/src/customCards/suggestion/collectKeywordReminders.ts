import { getKeywordReminderKey } from "#api/customCards/suggestion/getKeywordReminderKey";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";

const reminderAfterKeyword = /(<[^<>]*>)\.?\s*(\([^()]{15,}\))/g;
const cardFacts = /\[|lv\.|\//i;

export function collectKeywordReminders(texts: readonly string[]): Set<string> {
  const reminders = new Set<string>();
  for (const text of texts) {
    for (const [, keyword = "", reminder = ""] of normalizeClauseText(text).matchAll(reminderAfterKeyword)) {
      if (!cardFacts.test(reminder)) {
        reminders.add(getKeywordReminderKey({ keyword, reminder }));
      }
    }
  }
  return reminders;
}
