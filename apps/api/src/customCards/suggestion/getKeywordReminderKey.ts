type Params = { keyword: string; reminder: string };

export function getKeywordReminderKey({ keyword, reminder }: Params): string {
  return `${keyword}${reminder}`.toLowerCase().replace(/[\s.,]+/g, "");
}
