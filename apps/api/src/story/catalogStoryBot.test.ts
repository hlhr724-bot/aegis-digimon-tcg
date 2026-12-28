import { expect, it } from "vitest";
import { catalogStoryBattles } from "@aegis/shared/story/catalogStoryBattles";
import type { StoryBattle } from "@aegis/shared/story/StoryBattle";
import { runBotMatch } from "#api/bot/matchHarness";
import { getStoryScenario } from "#api/story/getStoryScenario";
import { getStorySeatDeck } from "#api/story/getStorySeatDeck";
import { handBuiltStoryOpponentDecks } from "#api/story/handBuiltStoryOpponentDecks";

const handBuiltDecks = [...new Set(handBuiltStoryOpponentDecks.values())];

function getOpponentDeckKey(battle: StoryBattle): string {
  const handBuilt = handBuiltStoryOpponentDecks.get(battle.id);
  return handBuilt ? `hand-built-${handBuiltDecks.indexOf(handBuilt)}` : `${battle.opponentDeckRef}`;
}

const matchups = [
  ...new Map(
    catalogStoryBattles.map((battle) => [`${battle.playerDeckRef}:${getOpponentDeckKey(battle)}`, battle.id]),
  ).values(),
];

it.each(matchups)(
  "finishes the catalog deck matchup without an engine error for %s",
  async (battleId) => {
    const fixture = getStoryScenario(battleId)!;
    const result = await runBotMatch({
      seed: 42,
      turnLimit: 120,
      seats: [{ deck: getStorySeatDeck({ fixture, seat: 0 }) }, { deck: getStorySeatDeck({ fixture, seat: 1 }) }],
    });
    expect(result.errors).toEqual([]);
    expect(result.timedOut).toBe(false);
    expect(result.turnCount).toBeGreaterThan(0);
  },
  60_000,
);
