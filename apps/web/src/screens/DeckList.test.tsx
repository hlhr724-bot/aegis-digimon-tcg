// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { I18nProvider } from "../i18n";
import { en } from "../i18n/en";
import type { DeckListing } from "../game/decks";
import { DeckList } from "./DeckList";
import { getDeckListSort, setDeckListSort } from "./deckListOrder";
import { DeckListLayout } from "@/screens/deckListLayout/DeckListLayout";
import { setDeckListLayout } from "@/screens/deckListLayout/setDeckListLayout";
import { getFavoriteDeckIds } from "@/screens/favoriteDecks/getFavoriteDeckIds";
import { setFavoriteDeckIds } from "@/screens/favoriteDecks/setFavoriteDeckIds";
import { accountApi } from "@/account/client";
import { communityApi } from "@/community/client";

afterEach(() => {
  cleanup();
  setDeckListSort("recent");
  setDeckListLayout(DeckListLayout.ROWS.value);
  setFavoriteDeckIds([]);
  vi.restoreAllMocks();
});

const deck = (id: string, name: string, cardId: string, updatedAt: number): DeckListing => ({
  id,
  name,
  color: "Red",
  blurb: "",
  mainDeck: [cardId],
  eggDeck: [],
  updatedAt,
});

function renderList(
  decks: DeckListing[] = [
    deck("a", "Beta", "BT1-027", 1),
    deck("b", "Alpha", "BT1-009", 2),
    deck("c", "Gamma", "BT1-009", 3),
  ],
  onMoveToFolder?: (deck: DeckListing, folder: string | undefined) => void,
  signedIn = false,
) {
  render(
    <I18nProvider>
      <DeckList
        decks={decks}
        activeDeckId="a"
        onEdit={() => undefined}
        onNew={() => undefined}
        onSelectDeck={() => undefined}
        onDuplicate={() => undefined}
        onDelete={() => undefined}
        onPlay={() => undefined}
        onTest={() => undefined}
        onMoveToFolder={onMoveToFolder}
        signedIn={signedIn}
      />
    </I18nProvider>,
  );
}

const names = () => screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);

describe("DeckList order and filter", () => {
  it("lists the most recently edited deck first by default", () => {
    renderList();
    expect(names()).toEqual(["Gamma", "Alpha", "Beta"]);
  });

  it("re-sorts by the chosen order and remembers it", () => {
    renderList();
    fireEvent.change(screen.getByRole("combobox", { name: en["redesign.decks.list.sort"] }), {
      target: { value: "name" },
    });
    expect(names()).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(getDeckListSort()).toBe("name");
  });

  it("filters by name and says when nothing matches", () => {
    renderList();
    const search = screen.getByRole("searchbox", { name: en["redesign.decks.list.search"] });
    fireEvent.change(search, { target: { value: "gam" } });
    expect(names()).toEqual(["Gamma"]);
    fireEvent.change(search, { target: { value: "omega" } });
    expect(screen.getByRole("status").textContent).toBe("No deck name contains “omega”.");
  });
});

describe("DeckList layout", () => {
  it("switches to large deck cards and remembers the choice", () => {
    renderList();
    const table = screen.getByRole("table");
    expect(table.getAttribute("data-layout")).toBe(DeckListLayout.ROWS.value);
    fireEvent.click(screen.getByRole("button", { name: en["deck.viewGrid"] }));
    expect(table.getAttribute("data-layout")).toBe(DeckListLayout.CARDS.value);
    expect(localStorage.getItem("aegis:deckListLayout")).toBe(DeckListLayout.CARDS.value);
  });
});

describe("DeckList views", () => {
  it("shows large covers with only deck names in the gallery and opens the editor from a cover", () => {
    const onEdit = vi.fn<(deck: DeckListing) => void>();
    render(
      <I18nProvider>
        <DeckList
          decks={[deck("a", "Beta", "BT1-027", 1)]}
          activeDeckId="a"
          onEdit={onEdit}
          onNew={() => undefined}
          onSelectDeck={() => undefined}
          onDuplicate={() => undefined}
          onDelete={() => undefined}
          onPlay={() => undefined}
          onTest={() => undefined}
        />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: en["deck.viewGallery"] }));
    expect(localStorage.getItem("aegis:deckListLayout")).toBe(DeckListLayout.GALLERY.value);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("button", { name: en["deck.delete"] })).toBeNull();
    expect(names()).toEqual(["Beta"]);
    fireEvent.click(screen.getByRole("button", { name: `${en["common.edit"]}: Beta` }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));
  });

  it("breaks each deck down into Digi-Eggs, Digimon, Tamers and Options in the detailed view", () => {
    renderList([
      {
        ...deck("a", "Beta", "BT1-009", 1),
        mainDeck: ["BT1-009", "BT1-009", "BT1-085", "BT1-090"],
        eggDeck: ["BT1-001"],
      },
    ]);
    fireEvent.click(screen.getByRole("button", { name: en["deck.viewDetailed"] }));
    const countOf = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
    expect(countOf(en["library.kind.DigiEgg"])).toBe("1");
    expect(countOf(en["library.kind.Digimon"])).toBe("2");
    expect(countOf(en["library.kind.Tamer"])).toBe("1");
    expect(countOf(en["library.kind.Option"])).toBe("1");
  });

  it("asks a signed-out player to sign in before showing deck performance", () => {
    const savedDeckPerformance = vi.spyOn(accountApi, "savedDeckPerformance");
    renderList();
    fireEvent.click(screen.getByRole("button", { name: en["deck.viewPerformance"] }));
    expect(screen.getByText(en["deck.performance.signedOut"])).toBeTruthy();
    expect(savedDeckPerformance).not.toHaveBeenCalled();
  });

  it("keeps play and edit accessible and moves secondary performance actions into the deck menu", async () => {
    const ready = {
      ...deck("b", "Royale", "BT6-085", 1),
      mainDeck: Array<string>(50).fill("BT6-085"),
      eggDeck: ["BT1-002"],
    };
    const onSelectDeck = vi.fn<(id: string) => void>();
    const onPlay = vi.fn<() => void>();
    const onEdit = vi.fn<(deck: DeckListing) => void>();
    vi.spyOn(communityApi, "publications").mockResolvedValue([]);
    vi.spyOn(accountApi, "savedDeckPerformance").mockResolvedValue([]);
    setDeckListLayout(DeckListLayout.PERFORMANCE.value);
    render(
      <I18nProvider>
        <DeckList
          decks={[ready]}
          activeDeckId="a"
          onEdit={onEdit}
          onNew={() => undefined}
          onSelectDeck={onSelectDeck}
          onDuplicate={() => undefined}
          onDelete={() => undefined}
          onPlay={onPlay}
          onTest={() => undefined}
          signedIn
        />
      </I18nProvider>,
    );
    await screen.findByText(en["deck.performance.empty"]);
    expect(screen.getByText(/1 egg$/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: en["common.edit"] }));
    expect(onEdit).toHaveBeenCalledWith(ready);
    fireEvent.click(screen.getByRole("button", { name: en["common.play"] }));
    expect(onSelectDeck).toHaveBeenCalledWith(ready.id);
    expect(onSelectDeck).toHaveBeenCalledBefore(onPlay);
    fireEvent.keyDown(screen.getByRole("button", { name: "More actions for Royale" }), { key: "ArrowDown" });
    const menu = within(await screen.findByRole("menu"));
    expect(menu.getByRole("menuitem", { name: en["deckMatchup.open"] })).toBeTruthy();
    expect(menu.getByRole("menuitem", { name: en["community.publish.action"] })).toBeTruthy();
    fireEvent.click(menu.getByRole("menuitem", { name: en["deck.setActive"] }));
    expect(onSelectDeck).toHaveBeenCalledTimes(2);
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it("keeps drafts editable without offering play, activation, testing or publication", async () => {
    vi.spyOn(communityApi, "publications").mockResolvedValue([]);
    vi.spyOn(accountApi, "savedDeckPerformance").mockResolvedValue([]);
    setDeckListLayout(DeckListLayout.PERFORMANCE.value);
    renderList([deck("b", "Draft", "BT1-009", 1)], undefined, true);
    await screen.findByText(en["deck.performance.empty"]);
    expect(screen.getByRole("button", { name: en["common.edit"] })).toBeTruthy();
    expect(screen.queryByRole("button", { name: en["common.play"] })).toBeNull();
    fireEvent.keyDown(screen.getByRole("button", { name: "More actions for Draft" }), { key: "Enter" });
    const menu = within(await screen.findByRole("menu"));
    expect(menu.getByRole("menuitem", { name: en["lobby.viewList"] })).toBeTruthy();
    expect(menu.queryByRole("menuitem", { name: en["deck.setActive"] })).toBeNull();
    expect(menu.queryByRole("menuitem", { name: en["deckMatchup.open"] })).toBeNull();
    expect(menu.queryByRole("menuitem", { name: en["community.publish.action"] })).toBeNull();
  });

  it("shows each saved deck's record and marks decks without games", async () => {
    vi.spyOn(communityApi, "publications").mockResolvedValue([]);
    vi.spyOn(accountApi, "savedDeckPerformance").mockResolvedValue([
      {
        deckId: "b",
        name: "Alpha",
        stats: { matches: 4, wins: 3, losses: 1, draws: 0 },
        mvp: { cardId: "BT1-009", winningAttacks: 2 },
      },
      { deckId: "a", name: "Beta", stats: { matches: 1, wins: 1, losses: 0, draws: 0 } },
    ]);
    renderList(undefined, undefined, true);
    fireEvent.click(screen.getByRole("button", { name: en["deck.viewPerformance"] }));
    const rows = screen.getAllByRole("row").slice(1);
    const alpha = within(rows[1]!);
    expect((await alpha.findByText(en["deck.performance.winRate"])).nextElementSibling?.textContent).toBe("75%");
    expect(alpha.getByText(en["deck.performance.matches"]).nextElementSibling?.textContent).toBe("4");
    expect(alpha.getByText(en["profile.filter.win"]).nextElementSibling?.textContent).toBe("3");
    expect(alpha.getByText(en["profile.filter.loss"]).nextElementSibling?.textContent).toBe("1");
    expect(alpha.getByText("MVP")).toBeTruthy();
    expect(alpha.getByText("Monodramon")).toBeTruthy();
    expect(alpha.getByText("BT1-009")).toBeTruthy();
    expect(alpha.getByText("2 winning attacks")).toBeTruthy();
    expect(within(rows[2]!).getByText(en["deck.performance.mvpHint"])).toBeTruthy();
    expect(within(rows[2]!).queryByText("MVP")).toBeNull();
    expect(within(rows[0]!).getByText(en["deck.performance.empty"])).toBeTruthy();
  });
});

describe("DeckList folders", () => {
  it("hides the folder tabs until a deck has a folder", () => {
    renderList();
    expect(screen.queryByRole("group", { name: en["deck.folder"] })).toBeNull();
  });

  it("filters by folder tab, including decks without a folder", () => {
    renderList([
      { ...deck("a", "Beta", "BT1-027", 1), folder: "Locals" },
      deck("b", "Alpha", "BT1-009", 2),
      { ...deck("c", "Gamma", "BT1-009", 3), folder: "Locals" },
    ]);
    const tabs = within(screen.getByRole("group", { name: en["deck.folder"] }));
    fireEvent.click(tabs.getByRole("button", { name: /^Locals/ }));
    expect(names()).toEqual(["Gamma", "Beta"]);
    fireEvent.click(tabs.getByRole("button", { name: new RegExp(`^${en["deck.folderNone"]}`) }));
    expect(names()).toEqual(["Alpha"]);
    fireEvent.click(tabs.getByRole("button", { name: new RegExp(`^${en["deck.folderAll"]}`) }));
    expect(names()).toEqual(["Gamma", "Alpha", "Beta"]);
  });

  it("moves a deck into an existing folder from the list", () => {
    const onMoveToFolder = vi.fn<(deck: DeckListing, folder: string | undefined) => void>();
    renderList(
      [{ ...deck("a", "Beta", "BT1-027", 1), folder: "Locals" }, deck("b", "Alpha", "BT1-009", 2)],
      onMoveToFolder,
    );
    fireEvent.click(screen.getByRole("button", { name: en["deck.folderAdd"] }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Locals" }));
    fireEvent.click(dialog.getByRole("button", { name: en["common.save"] }));
    expect(onMoveToFolder).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }), "Locals");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("DeckList favorites", () => {
  it("stars a deck, lists it first in every order and unstars it again", () => {
    renderList();
    const favoriteAlpha = screen.getAllByRole("button", { name: en["redesign.decks.list.favorite"] })[1]!;
    expect(favoriteAlpha.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(favoriteAlpha);
    expect(getFavoriteDeckIds()).toEqual(["b"]);
    expect(names()).toEqual(["Alpha", "Gamma", "Beta"]);
    fireEvent.click(screen.getAllByRole("button", { name: en["redesign.decks.list.favorite"] })[2]!);
    expect(names()).toEqual(["Alpha", "Beta", "Gamma"]);
    fireEvent.change(screen.getByRole("combobox", { name: en["redesign.decks.list.sort"] }), {
      target: { value: "name" },
    });
    expect(names()).toEqual(["Alpha", "Beta", "Gamma"]);
    const pressed = screen.getAllByRole("button", { name: en["redesign.decks.list.favorite"], pressed: true });
    expect(pressed).toHaveLength(2);
    expect(pressed[0]!.getAttribute("title")).toBe(en["redesign.decks.list.unfavorite"]);
    fireEvent.click(pressed[0]!);
    expect(names()).toEqual(["Beta", "Alpha", "Gamma"]);
  });
});

describe("DeckList read-only view", () => {
  it("opens a saved deck's card list without entering the editor", () => {
    const onEdit = vi.fn();
    render(
      <I18nProvider>
        <DeckList
          decks={[deck("a", "Beta", "BT1-027", 1)]}
          activeDeckId="a"
          onEdit={onEdit}
          onNew={() => undefined}
          onSelectDeck={() => undefined}
          onDuplicate={() => undefined}
          onDelete={() => undefined}
          onPlay={() => undefined}
          onTest={() => undefined}
        />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: en["lobby.viewList"] }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { level: 2 }).textContent).toBe("Beta");
    expect(within(dialog).queryByRole("button", { name: en["overlay.editUsedDeck"] })).toBeNull();
    expect(onEdit).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: en["common.close"] }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
