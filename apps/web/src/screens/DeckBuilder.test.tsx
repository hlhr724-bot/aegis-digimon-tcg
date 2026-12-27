// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  expect(onSaveDeck).toHaveBeenCalledExactlyOnceWith(
    { ...original, id: "custom-2", name: "Aggro (copy)", community: undefined },
    false,
  );
});
