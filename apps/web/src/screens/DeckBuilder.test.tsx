// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createBlankDeck, type DeckListing } from "@/game/decks";
import { I18nProvider } from "@/i18n/I18nProvider";
import { DeckBuilder } from "@/screens/DeckBuilder";

afterEach(cleanup);

it("duplicates a saved deck under a new id without its community link", () => {
  const original: DeckListing = {
    ...createBlankDeck([], "Red", "Aggro"),
    mainDeck: ["BT1-010"],
    mainDeckArts: ["BT1-010_P1"],
    folder: "Red decks",
    community: { id: "public", author: { id: "author", displayName: "Author" } },
  };
  const onSaveDeck = vi.fn<(deck: DeckListing, setActive: boolean) => void>();
  render(
    <I18nProvider>
      <DeckBuilder
        decks={[original]}
        activeDeckId={original.id}
        onSelectDeck={() => undefined}
        onSaveDeck={onSaveDeck}
        onDeleteDeck={() => undefined}
        onNav={() => undefined}
      />
    </I18nProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Duplicate deck" }));
  fireEvent.click(screen.getByRole("button", { name: "Duplicate deck" }));
  const id = expect.stringMatching(/^copy-[0-9a-f-]{36}$/);
  expect(onSaveDeck).toHaveBeenCalledTimes(2);
  expect(onSaveDeck).toHaveBeenLastCalledWith({ ...original, id, name: "Aggro (copy)", community: undefined }, false);
  const [first, second] = onSaveDeck.mock.calls.map(([deck]) => deck.id);
  expect(first).not.toBe(second);
});

it("changes the art of every card in the edited deck", async () => {
  const onSaveDeck = vi.fn<(deck: DeckListing, setActive: boolean) => void>();
  const editing = { ...createBlankDeck([], "Red", "Aggro"), mainDeck: ["BT1-010", "BT1-010"], eggDeck: ["BT1-001"] };
  render(
    <I18nProvider>
      <DeckBuilder
        decks={[editing]}
        activeDeckId={editing.id}
        initialEditingDeck={editing}
        onSelectDeck={() => undefined}
        onSaveDeck={onSaveDeck}
        onDeleteDeck={() => undefined}
        onNav={() => undefined}
      />
    </I18nProvider>,
  );
  expect(screen.queryByRole("textbox", { name: "Folder" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Deck options", expanded: false }));
  fireEvent.click(screen.getByRole("button", { name: "日本語" }));
  await waitFor(() =>
    expect(onSaveDeck.mock.lastCall?.[0]).toMatchObject({
      mainDeckArts: ["BT1-010-J", "BT1-010-J"],
      eggDeckArts: ["BT1-001-J"],
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Use parallel art" }));
  await waitFor(() =>
    expect(onSaveDeck.mock.lastCall?.[0]).toMatchObject({
      mainDeckArts: ["BT1-010_P1-J", "BT1-010_P1-J"],
      eggDeckArts: ["BT1-001-J"],
    }),
  );
  expect(screen.getByText("Cards without a matching image, left unchanged: 1")).toBeTruthy();
});
