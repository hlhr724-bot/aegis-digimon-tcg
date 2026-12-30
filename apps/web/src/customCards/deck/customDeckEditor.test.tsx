import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CustomDeckContents } from "@aegis/shared/customCards/CustomDeckContracts";
import { formatCustomDeckEntry } from "@aegis/shared/customCards/formatCustomDeckEntry";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { CustomDeckScreen } from "@/customCards/deck/CustomDeckScreen";
import type { CustomDeckTarget } from "@/customCards/navigation/CustomCardsRoute";
import { leaveGuard } from "@/customCards/editor/leave/leaveGuard";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { AppRoute } from "@/routes";

const setId = "K7M4Q2XP";
const EGG_NUMBER = 14;
const MANUAL_NUMBER = 13;
const RAISED_LIMIT_NUMBER = 12;
const TOKEN_NUMBER = 16;
const payload = createCustomBuildPayload({
  build: 61,
  cards: Array.from({ length: TOKEN_NUMBER }, (_, index) => ({
    cardNumber: index + 1,
    isScripted: index + 1 !== MANUAL_NUMBER,
    facts: {
      ...(index + 1 === TOKEN_NUMBER && { isToken: true }),
      ...(index + 1 >= EGG_NUMBER && index + 1 < TOKEN_NUMBER && { kind: CardKind.DigiEgg, level: 2 }),
      ...(index + 1 === RAISED_LIMIT_NUMBER && { maxCountInDeck: 50 }),
    },
  })),
});
const setPage = { setId, latestBuild: { setId, build: 70 }, libraryBuild: 61 };
const copiesOf = (cardNumber: number, count = 4) => Array<string>(count).fill(formatCustomDeckEntry(cardNumber));
const twelvePlaysets = Array.from({ length: 12 }, (_, index) => copiesOf(index + 1)).flat();
const scriptedMain = [...twelvePlaysets, "BT1-010", "BT1-010"];
const manualMain = [...twelvePlaysets, "BT1-010", ...copiesOf(MANUAL_NUMBER, 1)];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setViewportWidth(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const below = /width < (\d+)px/.exec(query)?.[1];
    const from = /width >= (\d+)px/.exec(query)?.[1];
    return {
      matches: (below !== undefined && width < Number(below)) || (from !== undefined && width >= Number(from)),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
  });
}

function stubSavedDeck(contents: Partial<CustomDeckContents>) {
  const deck = { deckId: "deck-1", setId, name: "Tide Watch", mainDeck: [], eggDeck: [], updatedAt: 1, ...contents };
  return stubCustomCardsFetch({
    "/custom-decks/deck-1": deck,
    "/custom-decks": { decks: [deck] },
    [`/${setId}/builds/61`]: payload,
    [`/${setId}`]: setPage,
  });
}

function openScreen(target: CustomDeckTarget = { kind: "deck", deckId: "deck-1" }) {
  const navigate = vi.fn<(route: AppRoute) => void>();
  render(
    <I18nProvider>
      <CustomDeckScreen
        target={target}
        signedIn
        onSignIn={() => undefined}
        navigate={(route) => leaveGuard.run(() => navigate(route))}
      />
    </I18nProvider>,
  );
  return navigate;
}

const findPanel = () => screen.findByRole("region", { name: "Your deck" });
const addFromPool = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

function getSentRequest(fetchStub: ReturnType<typeof stubCustomCardsFetch>, method: string) {
  const call = fetchStub.mock.calls.find(([, init]) => init?.method === method);
  return call && { url: String(call[0]), body: call[1]?.body ? JSON.parse(String(call[1].body)) : undefined };
}

describe("editing the cards of a custom deck", () => {
  it("adds and removes copies, puts eggs in the egg deck, and stops at four copies", async () => {
    stubSavedDeck({});
    openScreen();
    const panel = await findPanel();
    for (const count of [0, 1, 2, 3, 4]) {
      addFromPool(`Add Tide Card 1, ${count} in deck`);
    }
    expect(panel.textContent).toContain("4/50");
    expect(screen.getByText("You reached the copy limit for this card.")).toBeTruthy();
    expect(screen.getByRole("img", { name: "4 of 4" })).toBeTruthy();
    addFromPool("Add Tide Card 14, 0 in deck");
    expect(panel.textContent).toContain("1/5");
    fireEvent.click(screen.getByRole("button", { name: "Remove one Tide Card 1" }));
    expect(panel.textContent).toContain("3/50");
  });

  it("does not offer the Tokens of the set", async () => {
    stubSavedDeck({});
    openScreen();
    await findPanel();
    expect(screen.getByRole("button", { name: "Add Tide Card 15, 0 in deck" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add Tide Card 16, 0 in deck" })).toBeNull();
  });

  it("takes more than four copies of a card with a raised limit", async () => {
    stubSavedDeck({ mainDeck: copiesOf(RAISED_LIMIT_NUMBER) });
    openScreen();
    const panel = await findPanel();
    addFromPool("Add Tide Card 12, 4 in deck");
    expect(panel.textContent).toContain("5/50");
    expect(screen.getByRole("img", { name: "5 of 50" })).toBeTruthy();
    expect(screen.queryByText("You reached the copy limit for this card.")).toBeNull();
  });

  it("refuses a card for a full main deck and a full egg deck", async () => {
    stubSavedDeck({ mainDeck: scriptedMain, eggDeck: [...copiesOf(EGG_NUMBER), ...copiesOf(EGG_NUMBER + 1, 1)] });
    openScreen();
    const panel = await findPanel();
    addFromPool("Add Tide Card 13, 0 in deck");
    expect(screen.getByText("The main deck is full. Remove a card first.")).toBeTruthy();
    addFromPool("Add Tide Card 15, 1 in deck");
    expect(screen.getByText("The egg deck is full. Remove a card first.")).toBeTruthy();
    expect(panel.textContent).toContain("50/50");
    expect(panel.textContent).toContain("5/5");
  });

  it("removes a card that left the set", async () => {
    stubSavedDeck({ mainDeck: [...scriptedMain.slice(0, 48), "#099", "#099"] });
    openScreen();
    const panel = await findPanel();
    expect(panel.textContent).toContain("1 card is not in this version of the set.");
    fireEvent.click(within(panel).getByRole("button", { name: "Remove card #099" }));
    expect(panel.textContent).not.toContain("not in this version of the set");
  });

  it("shows one source at a time and the filters in a sheet on a medium screen", async () => {
    stubSavedDeck({});
    openScreen();
    await findPanel();
    fireEvent.click(screen.getByRole("button", { name: "Official" }));
    expect(screen.queryByRole("region", { name: "Tidebreak Rebellion" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Tidebreak Rebellion/ }));
    expect(screen.queryByRole("region", { name: "Official cards" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const sheet = screen.getByRole("dialog", { name: "Filters" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Digi-Egg" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Show 2 cards" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });
});

describe("where a custom deck can be played", () => {
  it("sends a deck with a Manual card to the manual table and explains why", async () => {
    stubSavedDeck({ mainDeck: manualMain });
    openScreen();
    const panel = await findPanel();
    expect(panel.textContent).toContain("1 Manual card. Play this deck in a private room on the manual table.");
    expect(panel.querySelectorAll("[data-blocks]")).toHaveLength(1);
    fireEvent.click(within(panel).getByRole("button", { name: "Why?" }));
    const dialog = screen.getByRole("dialog");
    const answers = within(dialog)
      .getAllByText(/^(Yes|No)$/)
      .map((answer) => answer.textContent);
    expect(answers).toEqual(["No", "No", "No", "Yes"]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove every copy of Tide Card 13" }));
    expect(document.activeElement).toBe(dialog);
    expect(panel.textContent).toContain("49/50 main deck cards. Finish this deck to play it.");
    expect(panel.querySelectorAll("[data-blocks]")).toHaveLength(0);
  });

  it("disables Play with a reason until the deck is complete", async () => {
    stubSavedDeck({ mainDeck: scriptedMain.slice(0, 49) });
    const navigate = openScreen();
    const panel = await findPanel();
    const play = within(panel).getByRole<HTMLButtonElement>("button", { name: "Play" });
    expect(play.disabled).toBe(true);
    expect(panel.textContent).toContain("Add 1 more main deck card to play.");
    fireEvent.click(
      within(panel)
        .getAllByRole("button", { name: /^Add / })
        .find((add) => !add.hasAttribute("disabled"))!,
    );
    expect(play.disabled).toBe(false);
    fireEvent.click(play);
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(customCardsRoutes.play({ setId, deckId: "deck-1", build: 61 })),
    );
  });
});

describe("saving a custom deck", () => {
  it("creates a new deck with set numbers and official ids, then opens it", async () => {
    vi.stubGlobal("crypto", { randomUUID: () => "new-deck" });
    const fetchStub = stubCustomCardsFetch({
      "/custom-decks/new-deck": {},
      [`/${setId}/builds/61`]: payload,
      [`/${setId}`]: setPage,
    });
    const navigate = openScreen({ kind: "newDeck", setId });
    const panel = await findPanel();
    fireEvent.change(within(panel).getByRole("textbox", { name: "Deck name" }), { target: { value: " Harbor " } });
    addFromPool("Add Tide Card 6, 0 in deck");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search cards" }), { target: { value: "BT1-010" } });
    const official = screen.getByRole("region", { name: "Official cards" });
    fireEvent.click(within(official).getAllByRole("button", { name: /^Add / })[0]!);
    fireEvent.click(within(panel).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(customCardsRoutes.deck({ deckId: "new-deck", build: 61 })),
    );
    expect(getSentRequest(fetchStub, "PUT")).toEqual({
      url: expect.stringMatching(/\/custom-decks\/new-deck$/),
      body: { setId, name: "Harbor", mainDeck: ["#006", "BT1-010"], eggDeck: [] },
    });
  });

  it("returns to the invited room after saving a playable deck", async () => {
    stubSavedDeck({ mainDeck: scriptedMain });
    const room = { code: "ABC234", mode: CustomPlayMode.PRIVATE_AUTOMATIC.value };
    const navigate = openScreen({ kind: "deck", deckId: "deck-1", build: 61, room });
    const panel = within(await findPanel());
    fireEvent.change(panel.getByRole("textbox", { name: "Deck name" }), { target: { value: "My deck" } });
    fireEvent.click(panel.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(
        customCardsRoutes.play({ setId, build: 61, deckId: "deck-1", roomCode: room.code, mode: room.mode }),
      ),
    );
  });

  it("keeps the unsaved deck on screen when saving fails", async () => {
    stubSavedDeck({});
    openScreen();
    const panel = await findPanel();
    expect(within(panel).getByRole<HTMLButtonElement>("button", { name: "Saved" }).disabled).toBe(true);
    addFromPool("Add Tide Card 6, 0 in deck");
    stubCustomCardsFetch({});
    fireEvent.click(within(panel).getByRole("button", { name: "Save" }));
    expect((await within(panel).findByRole("alert")).textContent).toContain("That did not work.");
    expect(panel.textContent).toContain("1/50");
    expect(within(panel).getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(false);
  });

  it("saves a showcase deck to the draft of the set", async () => {
    const facts = { kind: CardKind.Digimon, colors: [CardColor.Blue], evoCosts: [], attributes: [], types: [] };
    const fetchStub = stubCustomCardsFetch({
      "/showcase-decks/showcase-1": {},
      [`/${setId}`]: {
        setId,
        setCode: "TBR",
        name: "Tidebreak Rebellion",
        colors: [CardColor.Blue],
        cards: [
          {
            cardNumber: 6,
            facts: { ...facts, name: "Draft Card" },
            faceImageHash: null,
            script: null,
            scriptProblems: [],
          },
        ],
        showcaseDecks: [{ deckId: "showcase-1", name: "Starter", mainDeck: ["#006"], eggDeck: [] }],
      },
    });
    openScreen({ kind: "showcaseDeck", setId, deckId: "showcase-1" });
    const panel = await findPanel();
    addFromPool("Add Draft Card, 1 in deck");
    expect(within(panel).queryByRole("button", { name: "Play" })).toBeNull();
    fireEvent.click(within(panel).getByRole("button", { name: "Save" }));
    await within(panel).findByRole("button", { name: "Saved" });
    expect(getSentRequest(fetchStub, "PUT")).toEqual({
      url: expect.stringContaining(`/${setId}/`),
      body: { name: "Starter", mainDeck: ["#006", "#006"], eggDeck: [] },
    });
  });

  it("deletes a deck only after confirmation", async () => {
    const fetchStub = stubSavedDeck({});
    const navigate = openScreen();
    const panel = await findPanel();
    fireEvent.click(within(panel).getByRole("button", { name: "Delete deck" }));
    expect(getSentRequest(fetchStub, "DELETE")).toBeUndefined();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete deck" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(customCardsRoutes.cardLab()));
    expect(getSentRequest(fetchStub, "DELETE")?.url).toMatch(/\/custom-decks\/deck-1$/);
  });
});

describe("leaving a custom deck", () => {
  const goBack = () => fireEvent.click(screen.getByRole("link", { name: "Card Lab" }));

  it("asks before it drops unsaved cards, and leaves at once without changes", async () => {
    stubSavedDeck({});
    const navigate = openScreen();
    const panel = await findPanel();
    addFromPool("Add Tide Card 6, 0 in deck");
    goBack();
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(panel.textContent).toContain("1/50");
    fireEvent.click(screen.getByRole("button", { name: "Remove one Tide Card 6" }));
    goBack();
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.cardLab());
  });

  it("saves the deck before it leaves", async () => {
    const fetchStub = stubSavedDeck({});
    const navigate = openScreen();
    await findPanel();
    addFromPool("Add Tide Card 6, 0 in deck");
    goBack();
    fireEvent.click(screen.getByRole("button", { name: "Save and leave" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(customCardsRoutes.cardLab()));
    expect(getSentRequest(fetchStub, "PUT")?.body).toMatchObject({ mainDeck: ["#006"] });
  });

  it("stays with the cards when saving before leaving fails", async () => {
    stubSavedDeck({});
    const navigate = openScreen();
    const panel = await findPanel();
    addFromPool("Add Tide Card 6, 0 in deck");
    goBack();
    stubCustomCardsFetch({});
    fireEvent.click(screen.getByRole("button", { name: "Save and leave" }));
    expect((await within(panel).findByRole("alert")).textContent).toContain("That did not work.");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    expect(panel.textContent).toContain("1/50");
  });

  it("deletes a deck with unsaved cards without asking about them", async () => {
    stubSavedDeck({});
    const navigate = openScreen();
    const panel = await findPanel();
    addFromPool("Add Tide Card 6, 0 in deck");
    fireEvent.click(within(panel).getByRole("button", { name: "Delete deck" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete deck" }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(customCardsRoutes.cardLab()));
  });
});

describe("the custom deck on a narrow screen", () => {
  it("shows the pool with a dock and opens the deck in its place", async () => {
    setViewportWidth(390);
    stubSavedDeck({ mainDeck: manualMain, eggDeck: copiesOf(EGG_NUMBER, 2) });
    openScreen();
    const dock = await screen.findByRole("region", { name: "Deck summary" });
    expect(dock.textContent).toContain("50/50");
    expect(dock.textContent).toContain("2/5");
    expect(within(dock).getByRole("img", { name: /1 Manual cards/ })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Your deck" })).toBeNull();
    fireEvent.click(within(dock).getByRole("button", { name: "Open deck" }));
    const panel = screen.getByRole("region", { name: "Your deck" });
    expect(document.activeElement).toBe(panel);
    expect(screen.queryByRole("region", { name: "Available cards" })).toBeNull();
    fireEvent.click(within(panel).getByRole("button", { name: "Back to cards" }));
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Available cards" }));
    expect(screen.getByRole("region", { name: "Deck summary" })).toBeTruthy();
  });
});

it("reports a deck that is not available and tries again", async () => {
  stubCustomCardsFetch({ "/custom-decks": { decks: [] } });
  openScreen();
  expect((await screen.findByRole("alert")).textContent).toContain("This deck is not available.");
  stubSavedDeck({});
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await findPanel()).toBeTruthy();
});
