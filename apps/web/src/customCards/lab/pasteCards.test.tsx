// @vitest-environment jsdom
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import type {
  CreateCustomSetCardsRequest,
  CustomSetCardInput,
  OwnCustomSet,
} from "@aegis/shared/customCards/CustomSetContracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { replaceSetCard } from "@/customCards/editor/draft/replaceSetCard";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { joinRemainingTexts } from "@/customCards/lab/workspace/joinRemainingTexts";
import { readPastedCards } from "@/customCards/lab/workspace/readPastedCards";
import { SetWorkspaceScreen } from "@/customCards/lab/SetWorkspaceScreen";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";
import { refuseRequest } from "@/customCards/lab/testkit/refuseRequest";
import { renderLabScreen } from "@/customCards/lab/testkit/renderLabScreen";
import { stubLabFetch } from "@/customCards/lab/testkit/stubLabFetch";

const setId = "K7M4Q2XP";
const SET = `/account/custom-sets/${setId}`;
const DIGIMON = "(3)🟡 Lexamon 2000\n0🟡\nLv. 3 Rookie | Data | Fairy\n\n[On Play] <Draw 1>.\n\nI like this one";
const VANILLA = "(5)🔴 Embermon 6000\n2🔴\nLv. 4 Champion | Virus | Dragon";
const NO_DP = "(5)🔴 Cindermon\n2🔴\nLv. 4 Champion | Virus | Dragon";
const TAMER = "(3)🔴 Juno Vale\nHarbor Watch\n\n[Your Turn] Gain 1 memory.";
const SET_TEXT = ["My new set", DIGIMON, VANILLA, NO_DP, TAMER].join("\n\n");

type CreateCards = (request: CreateCustomSetCardsRequest, set: OwnCustomSet) => unknown;

function addToSet({ cards }: CreateCustomSetCardsRequest, set: OwnCustomSet): OwnCustomSet {
  const template = createOwnSet().cards[0]!;
  const added = cards.map((facts, index) => ({
    ...template,
    facts,
    cardNumber: set.cards.length + index + 1,
    faceImageHash: null,
  }));
  return { ...set, cards: [...set.cards, ...added] };
}

function openWorkspace(createCards: CreateCards, cards?: OwnCustomSet["cards"]) {
  const set = createOwnSet(cards && { cards });
  const sent: CreateCustomSetCardsRequest[] = [];
  const server = { set };
  stubLabFetch({
    [`GET ${SET}`]: () => server.set,
    [`POST ${SET}/cards`]: ({ body }) => {
      sent.push(body as CreateCustomSetCardsRequest);
      const answer = createCards(body as CreateCustomSetCardsRequest, set);
      if (!(answer instanceof Response)) {
        server.set = answer as OwnCustomSet;
      }
      return answer;
    },
    [`POST ${SET}/images`]: () => ({ hash: "b".repeat(64) }),
    ...Object.fromEntries(
      [3, 4, 5].map((cardNumber) => [
        `PUT ${SET}/cards/${cardNumber}`,
        ({ body }: { body: unknown }) => {
          const card = { ...(body as CustomSetCardInput), cardNumber, scriptProblems: [], updatedAt: 1 };
          server.set = replaceSetCard({ set: server.set, card });
          return card;
        },
      ]),
    ),
  });
  renderLabScreen({ signedIn: true, renderScreen: (props) => <SetWorkspaceScreen setId={setId} {...props} /> });
  return sent;
}

async function pasteCards(text: string) {
  fireEvent.click(await screen.findByRole("button", { name: "Paste cards" }));
  const dialog = within(screen.getByRole("dialog", { name: "Paste cards" }));
  fireEvent.change(dialog.getByLabelText("Text of your cards"), { target: { value: text } });
  return dialog;
}

type DialogQueries = Awaited<ReturnType<typeof pasteCards>>;

const getAddButton = (dialog: DialogQueries) => dialog.getByRole<HTMLButtonElement>("button", { name: "Add cards" });
const isAddBlocked = (dialog: DialogQueries) => getAddButton(dialog).getAttribute("aria-disabled") === "true";
const getCard = (dialog: DialogQueries, name: string) => dialog.getByRole<HTMLInputElement>("checkbox", { name });

beforeEach(stubCardEditorBrowser);

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "fonts");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("pasting many cards into a set", () => {
  it("previews the cards, leaves out the ones the author clears, and shows the new cards in the list", async () => {
    const sent = openWorkspace(addToSet);
    fireEvent.change(await screen.findByLabelText("Search set cards"), { target: { value: "Blipmon" } });
    const dialog = await pasteCards(SET_TEXT);

    expect(dialog.getByRole("region", { name: "Cards read: 4" })).toBeTruthy();
    expect(dialog.getByText("Digimon · Yellow · Lv.3 · Play cost 3 · 2000 DP")).toBeTruthy();
    const unplaced = dialog.getByText("Lines Aegis did not place: 1").closest("details")!;
    expect(unplaced.open).toBe(false);
    expect(within(unplaced).getByText("I like this one")).toBeTruthy();
    const unread = dialog.getByText("Lines Aegis did not read: 1").closest("details")!;
    expect(within(unread).getByText("My new set")).toBeTruthy();
    expect(getCard(dialog, "Cindermon").disabled).toBe(true);
    expect(dialog.getByText("Aegis cannot add this card. Missing or not allowed: DP")).toBeTruthy();
    expect(dialog.getByText("Cards with a problem: 1")).toBeTruthy();
    expect(dialog.getAllByRole("checkbox")[0]).toBe(getCard(dialog, "Cindermon"));
    expect(dialog.getByText(/start as Manual/)).toBeTruthy();
    expect(dialog.getByText("Cards to add: 3. Places left in this set: 118.")).toBeTruthy();

    fireEvent.click(getCard(dialog, "Juno Vale"));
    expect(dialog.getByText("Cards to add: 2. Places left in this set: 118.")).toBeTruthy();
    fireEvent.click(getAddButton(dialog));

    expect(await screen.findByRole("dialog", { name: "Make card images" })).toBeTruthy();
    expect(await screen.findByText("Card images made: 2")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Make card images/ })).toBeNull();
    expect(sent.map(({ cards }) => cards.map(({ name }) => name))).toEqual([["Lexamon", "Embermon"]]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Edit Lexamon" }));
    expect(screen.getByRole("button", { name: "Edit Embermon" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit Buoymon" })).toBeTruthy();
  });

  it("does not add more cards than the set can hold", async () => {
    const [card] = createOwnSet().cards;
    openWorkspace(
      addToSet,
      Array.from({ length: 119 }, (_, index) => ({ ...card!, cardNumber: index + 1 })),
    );
    const dialog = await pasteCards(SET_TEXT);
    expect(dialog.getByText(/Cards to leave out: 2/)).toBeTruthy();
    expect(isAddBlocked(dialog)).toBe(true);
    fireEvent.click(getCard(dialog, "Lexamon"));
    fireEvent.click(getCard(dialog, "Embermon"));
    expect(dialog.queryByText(/Cards to leave out/)).toBeNull();
    expect(isAddBlocked(dialog)).toBe(false);
  });

  it.each([
    [
      "how many cards still fit",
      () => new Response(JSON.stringify({ error: "limit_reached", freeCardSlots: 1 }), { status: 409 }),
      "Aegis did not add any cards. Places left in this set: 1.",
    ],
    [
      "which card the server refused",
      () =>
        new Response(
          JSON.stringify({
            error: "name_not_allowed",
            problems: [{ path: ["cards", 1], code: "invalid_value" }],
          }),
          { status: 422 },
        ),
      /“Embermon” has text or a value that is not allowed/,
    ],
    [
      "that the connection failed",
      () => {
        throw new TypeError("Failed to fetch");
      },
      /Check your connection and try again/,
    ],
    ["that custom cards are off", () => refuseRequest("not_available"), /not available for your account/],
  ])("says %s and keeps the text", async (_, refuse, message) => {
    openWorkspace(refuse);
    const dialog = await pasteCards(SET_TEXT);
    getAddButton(dialog).focus();
    fireEvent.click(getAddButton(dialog));
    expect((await dialog.findByRole("alert")).textContent).toMatch(message);
    expect(document.activeElement).toBe(getAddButton(dialog));
    expect(dialog.getByLabelText<HTMLTextAreaElement>("Text of your cards").value).toBe(SET_TEXT);
    await waitFor(() => expect(dialog.queryByRole("region", { name: "Cards read: 4" })).toBeTruthy());
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the lines of a card whose value is not allowed", async () => {
    openWorkspace(addToSet);
    const dialog = await pasteCards([VANILLA, DIGIMON.replace("2000", "25000")].join("\n\n"));
    const problem = dialog.getByText(/Missing or not allowed: DP/).closest("li")!;
    expect(dialog.getAllByRole("listitem")[0]).toBe(problem);
    expect(problem.querySelector("details")!.open).toBe(true);
  });

  it("says nothing about problems when every card can be added", async () => {
    openWorkspace(addToSet);
    const dialog = await pasteCards(VANILLA);
    expect(dialog.queryByText(/Cards with a problem/)).toBeNull();
  });

  it("keeps the cards the author left out when the text changes around them", async () => {
    openWorkspace(addToSet);
    const dialog = await pasteCards([DIGIMON, VANILLA].join("\n\n"));
    const changeText = (value: string) =>
      fireEvent.change(dialog.getByLabelText("Text of your cards"), { target: { value } });
    fireEvent.click(getCard(dialog, "Embermon"));
    changeText([DIGIMON, TAMER, VANILLA].join("\n\n"));
    expect([getCard(dialog, "Juno Vale").checked, getCard(dialog, "Embermon").checked]).toEqual([true, false]);
    changeText(VANILLA);
    expect(getCard(dialog, "Embermon").checked).toBe(false);
    changeText("");
    changeText(VANILLA);
    expect(getCard(dialog, "Embermon").checked).toBe(true);
  });

  it("keeps the text and the left-out cards for the next opening until the cards are added", async () => {
    openWorkspace(addToSet);
    const dialog = await pasteCards([DIGIMON, VANILLA].join("\n\n"));
    fireEvent.click(getCard(dialog, "Embermon"));
    fireEvent.keyDown(dialog.getByLabelText("Text of your cards"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Paste cards" }));
    const reopened = within(screen.getByRole("dialog", { name: "Paste cards" }));
    expect(getCard(reopened, "Embermon").checked).toBe(false);
    fireEvent.click(getAddButton(reopened));
    expect(await screen.findByText("Card images made: 1")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Paste cards" }));
    expect(screen.getByLabelText<HTMLTextAreaElement>("Text of your cards").value).toBe("");
  });

  it("keeps only the text of the card it could not add", async () => {
    const sent = openWorkspace(addToSet);
    const dialog = await pasteCards([DIGIMON, NO_DP, VANILLA].join("\n\n"));
    fireEvent.click(getCard(dialog, "Lexamon"));
    fireEvent.click(getAddButton(dialog));
    expect(await screen.findByText("Card images made: 1")).toBeTruthy();
    expect(sent[0]!.cards.map(({ name }) => name)).toEqual(["Embermon"]);

    fireEvent.click(screen.getByRole("button", { name: "Paste cards" }));
    const reopened = within(screen.getByRole("dialog", { name: "Paste cards" }));
    expect(reopened.getByLabelText<HTMLTextAreaElement>("Text of your cards").value).toBe(NO_DP);
    expect(reopened.getByRole("region", { name: "Cards read: 1" })).toBeTruthy();
    expect(reopened.getByText("Cards with a problem: 1")).toBeTruthy();
  });

  it("leaves the box empty when only a title line was not read", async () => {
    openWorkspace(addToSet);
    const dialog = await pasteCards(["My new set", DIGIMON, VANILLA, TAMER].join("\n\n"));
    fireEvent.click(getAddButton(dialog));
    expect(await screen.findByText("Card images made: 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Paste cards" }));
    expect(screen.getByLabelText<HTMLTextAreaElement>("Text of your cards").value).toBe("");
  });

  it("keeps the unread text and the cards with a problem in their original order", () => {
    const tooLong = `${TAMER}${"x".repeat(customCardLimits.pastedCardTextMaxLength)}`;
    const laterProblem = NO_DP.replace("Cindermon", "Ashmon");
    const text = ["My new set", NO_DP, DIGIMON, tooLong, laterProblem].join("\n\n");
    const { remainingTexts } = readPastedCards(text)!;
    const remainingText = joinRemainingTexts({ text, remainingTexts });
    expect(remainingText).toBe(["My new set", NO_DP, tooLong, laterProblem].join("\n\n"));
    expect(readPastedCards(remainingText)!.remainingTexts).toEqual(remainingTexts);
  });

  it("stays open and sends one request while the cards are being added", async () => {
    const sent = openWorkspace(addToSet);
    const dialog = await pasteCards(VANILLA);
    const answer = vi.mocked(fetch).getMockImplementation()!;
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input).endsWith("/cards")) {
        await held;
      }
      return answer(input, init);
    });
    const addButton = getAddButton(dialog);
    addButton.focus();
    fireEvent.click(addButton);
    expect(addButton.textContent).toBe("Adding cards…");
    expect(document.activeElement).toBe(addButton);
    fireEvent.click(addButton);
    fireEvent.keyDown(addButton, { key: "Escape" });
    fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    fireEvent.click(document.querySelector(".aegis-dialog-layer")!);
    expect(screen.getByRole("dialog", { name: "Paste cards" })).toBeTruthy();
    release();
    expect(await screen.findByText("Card images made: 1")).toBeTruthy();
    expect(sent).toHaveLength(1);
  });

  it("explains a text without cards and a text that is too long", async () => {
    openWorkspace(addToSet, []);
    const dialog = await pasteCards("Lv.6 - Tidelordmon\nPlay Cost: 12");
    expect(dialog.getByText(/Aegis cannot read this text/)).toBeTruthy();
    expect(dialog.getByRole("figure")).toBeTruthy();
    expect(isAddBlocked(dialog)).toBe(true);
    fireEvent.change(dialog.getByLabelText("Text of your cards"), { target: { value: "a".repeat(240_001) } });
    expect(dialog.getByText("This text is too long. Paste fewer cards at a time.")).toBeTruthy();
    expect(isAddBlocked(dialog)).toBe(true);
  });
});
