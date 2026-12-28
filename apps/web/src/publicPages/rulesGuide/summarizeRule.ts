const MAX_DESCRIPTION_LENGTH = 155;

export function summarizeRule(text: string): string {
  if (text.length <= MAX_DESCRIPTION_LENGTH) {
    return text;
  }
  const start = text.slice(0, MAX_DESCRIPTION_LENGTH);
  const sentenceEnd = start.lastIndexOf(". ");
  if (sentenceEnd > MAX_DESCRIPTION_LENGTH / 2) {
    return start.slice(0, sentenceEnd + 1);
  }
  return `${start.slice(0, start.lastIndexOf(" "))}…`;
}
