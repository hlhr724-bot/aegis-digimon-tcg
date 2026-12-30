type Params = { text: string | undefined; sentence: string };

function joinSpaces(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function hasCustomSentence({ text = "", sentence }: Params): boolean {
  return joinSpaces(text).includes(joinSpaces(sentence));
}
