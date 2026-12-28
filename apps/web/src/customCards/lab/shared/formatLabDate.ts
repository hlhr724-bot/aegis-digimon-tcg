import type { Locale } from "@/i18n/locales";

type Params = { timestamp: number; locale: Locale };

export function formatLabDate({ timestamp, locale }: Params): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(timestamp);
}
