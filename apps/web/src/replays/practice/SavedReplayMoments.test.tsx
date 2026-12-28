import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReplayPosition, ReplayPositionSeat } from "@aegis/shared/replays/practice/ReplayPosition";
import { I18nProvider } from "@/i18n";
import type { ReplayPracticeOpponent } from "@/replays/practice/ReplayPracticeOpponent";
import { SavedReplayMoments } from "@/replays/practice/SavedReplayMoments";
import { savedReplayPositions } from "@/replays/practice/savedReplayPositions";

function seat(name: string): ReplayPositionSeat {
  return {
    name,
    hand: [],
    deck: [],
    eggDeck: [],
    security: [],
    trash: [],
    delayZone: [],
    battleArea: [],
    breeding: null,
  };
}

const position: ReplayPosition = {
  turnSeat: 0,
  turnCount: 6,
  firstPlayersFirstTurn: false,
  memory: 2,
  seats: [seat("Me"), seat("Rival")],
};

function renderList() {
  const onPlay = vi.fn<(played: ReplayPosition, opponent: ReplayPracticeOpponent) => void>();
  render(
    <I18nProvider>
      <SavedReplayMoments onPlay={onPlay} />
    </I18nProvider>,
  );
  return onPlay;
}

function forgetAll() {
  for (const saved of savedReplayPositions.list()) savedReplayPositions.remove(saved.id);
}

beforeEach(forgetAll);
afterEach(() => {
  cleanup();
  forgetAll();
});

it("shows nothing while no moment is saved", () => {
  renderList();

  expect(screen.queryByRole("heading", { name: "Saved moments" })).toBeNull();
});

it("starts a saved moment against the bot, on both sides or with a friend", () => {
  savedReplayPositions.save(position);
  const onPlay = renderList();

  expect(screen.getByText("Me vs Rival, turn 7")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Play from here" }));
  expect(onPlay).toHaveBeenLastCalledWith(position, "bot");
  fireEvent.click(screen.getByRole("button", { name: "Play both sides" }));
  expect(onPlay).toHaveBeenLastCalledWith(position, "both-seats");
  fireEvent.click(screen.getByRole("button", { name: "Play with a friend" }));
  expect(onPlay).toHaveBeenLastCalledWith(position, "friend");
});

it("deletes a saved moment", () => {
  savedReplayPositions.save(position);
  renderList();

  fireEvent.click(screen.getByRole("button", { name: "Delete: Me vs Rival, turn 7" }));

  expect(screen.queryByText("Me vs Rival, turn 7")).toBeNull();
  expect(savedReplayPositions.list()).toEqual([]);
});
