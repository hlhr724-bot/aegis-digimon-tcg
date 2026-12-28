import { storyTipsEn } from "@/i18n/storyTips.en";

type StoryTipKey = keyof typeof storyTipsEn;

export function getStoryTipKey(battleId: string): StoryTipKey | undefined {
  const key = `story.tip.${battleId}`;
  return Object.hasOwn(storyTipsEn, key) ? (key as StoryTipKey) : undefined;
}
