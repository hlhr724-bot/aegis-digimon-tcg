import { normalizeCommunityCardText } from "@aegis/shared/customCards/import/normalizeCommunityCardText";

type Params = { text: string; remainingTexts: readonly string[] };

export function joinRemainingTexts({ text, remainingTexts }: Params): string {
  const normalized = normalizeCommunityCardText(text);
  return remainingTexts
    .map((remainingText) => ({ remainingText, index: normalized.indexOf(remainingText) }))
    .sort((first, second) => first.index - second.index)
    .map(({ remainingText }) => remainingText)
    .join("\n\n");
}
