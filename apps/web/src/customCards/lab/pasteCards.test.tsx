// @vitest-environment jsdom
import type {
  CreateCustomSetCardsRequest,
  CustomSetCardInput,
  OwnCustomSet,
} from "@aegis/shared/customCards/CustomSetContracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { replaceSetCard } from "@/customCards/editor/draft/replaceSetCard";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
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
      [3, 4].map((cardNumber) => [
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
    const unplaced = dialog.getByText("Lines not placed: 1").closest("details")!;
    expect(unplaced.open).toBe(false);
    expect(within(unplaced).getByText("I like this one")).toBeTruthy();
    const unread = dialog.getByText("Lines outside the cards: 1").closest("details")!;
    expect(within(unread).getByText("My new set")).toBeTruthy();
    expect(getCard(dialog, "Cindermon").disabled).toBe(true);
    expect(dialog.getByText("Aegis cannot add this card. Missing: DP")).toBeTruthy();
    expect(dialog.getAllByText("Manual")).toHaveLength(2);
    expect(dialog.getByText(/start as Manual/)).toBeTruthy();
    expect(dialog.getByText("Cards to add: 3. Free places in this set: 118.")).toBeTruthy();

    fireEvent.click(getCard(dialog, "Juno Vale"));
    expect(dialog.getByText("Cards to add: 2. Free places in this set: 118.")).toBeTruthy();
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
    expect(getAddButton(dialog).disabled).toBe(true);
    fireEvent.click(getCard(dialog, "Lexamon"));
    fireEvent.click(getCard(dialog, "Embermon"));
    expect(dialog.queryByText(/Cards to leave out/)).toBeNull();
    expect(getAddButton(dialog).disabled).toBe(false);
  });

  it.each([
    [
      "how many cards still fit",
      () => new Response(JSON.stringify({ error: "limit_reached", freeCardSlots: 1 }), { status: 409 }),
      "No card was added. Free places in this set: 1.",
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
    fireEvent.click(getAddButton(dialog));
    expect((await dialog.findByRole("alert")).textContent).toMatch(message);
    expect(dialog.getByLabelText<HTMLTextAreaElement>("Text of your cards").value).toBe(SET_TEXT);
    await waitFor(() => expect(dialog.queryByRole("region", { name: "Cards read: 4" })).toBeTruthy());
  });

  it("explains a text without cards and a text that is too long", async () => {
    openWorkspace(addToSet, []);
    const dialog = await pasteCards("Lv.6 - Tidelordmon\nPlay Cost: 12");
    expect(dialog.getByText(/Aegis cannot read this text/)).toBeTruthy();
    expect(dialog.getByRole("figure")).toBeTruthy();
    expect(getAddButton(dialog).disabled).toBe(true);
    fireEvent.change(dialog.getByLabelText("Text of your cards"), { target: { value: "a".repeat(240_001) } });
    expect(dialog.getByText("This text is too long. Paste fewer cards at a time.")).toBeTruthy();
    expect(getAddButton(dialog).disabled).toBe(true);
  });
});
