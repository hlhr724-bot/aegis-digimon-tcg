import { colorWords } from "#api/customCards/suggestion/colorWords";

type Params = { keyword: string; reminder: string };

export function getKeywordReminderKey({ keyword, reminder }: Params): string {
  const colors: string[] = [];
  return `${keyword}${reminder}`
    .toLowerCase()
    .replace(colorWords, (color) => {
      const position = colors.indexOf(color);
      return `color${position === -1 ? colors.push(color) : position + 1}`;
    })
    .replace(/[\s.,]+/g, "");
}
