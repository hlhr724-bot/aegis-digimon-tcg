import { beforeEach, expect, it, vi } from "vitest";
import type { ReplayPosition, ReplayPositionSeat } from "@aegis/shared/replays/practice/ReplayPosition";

const STORAGE_KEY = "aegis.replay-practice.saved";

function seat(name: string): ReplayPositionSeat {
  return {
    name,
    hand: ["BT1-010"],
    deck: ["BT1-011"],
    eggDeck: ["BT1-001"],
    security: ["BT1-012"],
    trash: [],
    delayZone: [],
    battleArea: [],
    breeding: null,
  };
}

function position(turnCount = 3): ReplayPosition {
  return { turnSeat: 0, turnCount, firstPlayersFirstTurn: false, memory: 2, seats: [seat("Me"), seat("Rival")] };
}

async function loadStore() {
  vi.resetModules();
  return (await import("@/replays/practice/savedReplayPositions")).savedReplayPositions;
}

beforeEach(() => localStorage.clear());

it("keeps a saved position in this browser, newest first", async () => {
  const store = await loadStore();

  expect(store.save(position(3))).toBe(true);
  expect(store.save(position(5))).toBe(true);

  expect(store.list().map((saved) => saved.position.turnCount)).toEqual([5, 3]);
  expect((await loadStore()).list().map((saved) => saved.position.turnCount)).toEqual([5, 3]);
});

it("deletes one saved position", async () => {
  const store = await loadStore();
  store.save(position(3));
  store.save(position(5));

  store.remove(store.list()[0]!.id);

  expect(store.list().map((saved) => saved.position.turnCount)).toEqual([3]);
  expect((await loadStore()).list()).toHaveLength(1);
});

it("refuses a new position when the limit is reached", async () => {
  const store = await loadStore();
  for (let turn = 0; turn < store.limit; turn++) expect(store.save(position(turn))).toBe(true);

  expect(store.save(position(99))).toBe(false);
  expect(store.list()).toHaveLength(store.limit);
});

it("reports a position the browser refuses to store", async () => {
  const store = await loadStore();
  const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("full", "QuotaExceededError");
  });

  expect(store.save(position())).toBe(false);
  expect(store.list()).toEqual([]);
  setItem.mockRestore();
});

it.each([
  ["text that is not JSON", "{"],
  ["a value that is not a list", JSON.stringify({ id: "a" })],
  ["an entry with a malformed position", JSON.stringify([{ id: "a", savedAt: 1, position: { turnSeat: 3 } }])],
])("ignores %s in storage", async (_label, stored) => {
  localStorage.setItem(STORAGE_KEY, stored);

  expect((await loadStore()).list()).toEqual([]);
});
