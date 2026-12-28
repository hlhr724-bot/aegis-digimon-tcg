import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type {
  ReplayPosition,
  ReplayPositionPermanent,
  ReplayPositionSeat,
} from "@aegis/shared/replays/practice/ReplayPosition";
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

function permanent(card: string, suspended = false): ReplayPositionPermanent {
  return { card, under: [], linked: [], suspended };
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

  expect(screen.getByRole("heading", { name: "Me vs Rival, turn 7" }).textContent).toBe("Me vs Rival");
  expect(screen.getByText(/^Turn 7 ·/)).toBeTruthy();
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

  expect(screen.queryByRole("heading", { name: "Me vs Rival, turn 7" })).toBeNull();
  expect(savedReplayPositions.list()).toEqual([]);
});

it("shows both boards, counts, turn owner and memory of a saved moment", () => {
  savedReplayPositions.save({
    ...position,
    turnSeat: 1,
    seats: [
      { ...seat("Me"), hand: ["BT1-010", "BT1-010"], security: ["BT1-010"] },
      {
        ...seat("Rival"),
        hand: ["BT1-029"],
        battleArea: ["BT1-029", ...Array.from({ length: 7 }, () => "BT1-010")].map((card) => permanent(card)),
      },
    ],
  });
  renderList();

  expect(screen.getByRole("img", { name: /^Opponent: Gabumon, Agumon/ }).textContent).toBe("+2");
  expect(screen.getByRole("img", { name: "You: no Digimon in play" })).toBeTruthy();
  expect(Array.from(document.querySelectorAll("dl"), (counts) => counts.textContent)).toEqual([
    "Hand1Security0",
    "Hand2Security1",
  ]);
  expect(screen.getByText("Opponent's turn")).toBeTruthy();
  expect(screen.getByText("Memory: -2")).toBeTruthy();
});

it.each([
  { turnSeat: 0 as const, memory: 3, shown: "Memory: +3" },
  { turnSeat: 1 as const, memory: 3, shown: "Memory: -3" },
  { turnSeat: 1 as const, memory: -1, shown: "Memory: +1" },
  { turnSeat: 1 as const, memory: 0, shown: "Memory: 0" },
])("shows memory from the viewer's side: $shown", ({ turnSeat, memory, shown }) => {
  savedReplayPositions.save({ ...position, turnSeat, memory });
  renderList();

  expect(screen.getByText(shown)).toBeTruthy();
});

it("marks suspended cards and tells them apart in the text alternative", () => {
  savedReplayPositions.save({
    ...position,
    seats: [{ ...seat("Me"), battleArea: [permanent("BT1-029", true), permanent("BT1-010")] }, seat("Rival")],
  });
  renderList();

  const board = screen.getByRole("img", { name: "You: Gabumon (Suspended), Agumon" });
  expect(Array.from(board.querySelectorAll("[data-suspended]"), (card) => card.getAttribute("data-suspended"))).toEqual(
    ["true", "false"],
  );
});

it("shows the breeding area apart from an empty battle area", () => {
  savedReplayPositions.save({
    ...position,
    seats: [{ ...seat("Me"), breeding: permanent("BT1-010") }, seat("Rival")],
  });
  renderList();

  const board = screen.getByRole("img", { name: "You: no Digimon in play. Breeding area: Agumon" });
  expect(board.querySelector(".saved-replay-moments__breeding")?.textContent).toBe("Breeding area");
  expect(board.querySelectorAll(".saved-replay-moments__card")).toHaveLength(1);
  expect(screen.getByRole("img", { name: "Opponent: no Digimon in play" })).toBeTruthy();
});

it("describes each practice button with its own moment", () => {
  savedReplayPositions.save(position);
  savedReplayPositions.save({ ...position, turnCount: 8 });
  renderList();

  const descriptions = screen
    .getAllByRole("button", { name: "Play with a friend" })
    .map((button) => document.getElementById(button.getAttribute("aria-describedby") ?? "")?.ariaLabel);
  expect(descriptions).toEqual(["Me vs Rival, turn 9", "Me vs Rival, turn 7"]);
});

it("keeps keyboard focus near a deleted moment", () => {
  for (const turnCount of [0, 1, 2]) savedReplayPositions.save({ ...position, turnCount });
  render(
    <I18nProvider>
      <section>
        <button type="button">Open a file</button>
      </section>
      <SavedReplayMoments onPlay={vi.fn<() => void>()} />
    </I18nProvider>,
  );
  const remove = (turn: number) =>
    fireEvent.click(screen.getByRole("button", { name: `Delete: Me vs Rival, turn ${turn}` }));
  const getFocusedName = () =>
    document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent;

  remove(2);
  expect(getFocusedName()).toBe("Delete: Me vs Rival, turn 1");
  remove(1);
  expect(getFocusedName()).toBe("Delete: Me vs Rival, turn 3");
  remove(3);
  expect(getFocusedName()).toBe("Open a file");
});

it("shows six moments until the rest is asked for", () => {
  for (let turnCount = 0; turnCount < 8; turnCount += 1) savedReplayPositions.save({ ...position, turnCount });
  renderList();
  expect(screen.getAllByRole("listitem")).toHaveLength(6);

  fireEvent.click(screen.getByRole("button", { name: "Show more (2)" }));

  expect(screen.getAllByRole("listitem")).toHaveLength(8);
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Me vs Rival, turn 2" }));
  expect(screen.queryByRole("button", { name: /^Show more/ })).toBeNull();
});
