import { communityCardColors } from "#shared/customCards/import/communityCardColors";

export function normalizeCommunityCardText(text: string): string {
  const withEmoji = communityCardColors.reduce(
    (current, [emoji, color]) => current.replaceAll(`:${color.toLowerCase()}_circle:`, emoji),
    text,
  );
  return withEmoji
    .replaceAll(/\r\n?/g, "\n")
    .replaceAll(/[\t\p{Zs}]/gu, " ")
    .replaceAll(/[^\P{C}\n]|\uFE0F/gu, "");
}
