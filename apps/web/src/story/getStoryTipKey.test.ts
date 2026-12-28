import { expect, it } from "vitest";
import { StoryDifficulty } from "@aegis/shared/story/StoryDifficulty";
import { getStoryBattleDifficulty } from "@aegis/shared/story/getStoryBattleDifficulty";
import { storyBattles } from "@aegis/shared/story/storyBattles";
import { storyTipsEn } from "@/i18n/storyTips.en";
import { getStoryTipKey } from "@/story/getStoryTipKey";

it("ties every tip to a playable boss battle", () => {
  const tipped = storyBattles.filter((battle) => getStoryTipKey(battle.id));
  expect(tipped).toHaveLength(Object.keys(storyTipsEn).filter((key) => key.startsWith("story.tip.")).length);
  for (const battle of tipped) {
    expect(battle.playable).toBe(true);
    expect(getStoryBattleDifficulty({ battleId: battle.id })?.value).toBe(StoryDifficulty.BOSS.value);
  }
});

it("returns nothing for a battle without a tip", () => {
  expect(getStoryTipKey("dw1-001")).toBeUndefined();
});
