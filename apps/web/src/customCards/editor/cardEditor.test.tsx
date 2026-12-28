// @vitest-environment jsdom
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";
import { refuseRequest } from "@/customCards/lab/testkit/refuseRequest";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";

const DRAW_SCRIPT = JSON.stringify(
  { effects: [{ trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }] },
  null,
  2,
);

const openStep = (name: RegExp) =>
  fireEvent.click(within(screen.getByRole("navigation", { name: "Card steps" })).getByRole("button", { name }));
const clickButton = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function suggestWithSong({ effectText = "" }: Record<string, string>) {
  const { script, clauses } = createSuggestion({ script: DRAW_SCRIPT });
  const song = createSuggestion({
    clause: { text: "Everyone sings.", match: CustomClauseMatch.NONE.value, cardIds: [] },
  });
  const hasSong = effectText.includes("Everyone sings.");
  return { script, isComplete: !hasSong, clauses: hasSong ? [...clauses, ...song.clauses] : clauses };
}

function createSetWithScript(script: string): OwnCustomSet {
  const set = createOwnSet();
  return { ...set, cards: set.cards.map((card) => ({ ...card, script })) };
}

const suggestDraw = () => createSuggestion({ script: DRAW_SCRIPT });
const openSentence = async (words: RegExp) => fireEvent.click(await screen.findByRole("button", { name: words }));
const getConfirmButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Yes, both say the same" });
const chooseInMenu = async ({ sentence, action }: { sentence: RegExp; action: string }) => {
  fireEvent.keyDown(screen.getByRole("button", { name: sentence }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: action }));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
};

beforeEach(stubCardEditorBrowser);

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  Reflect.deleteProperty(document, "fonts");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("card details", () => {
  it("shows only the fields that apply to the card kind", async () => {
    openCardEditor({ set: createOwnSet() });
    await screen.findByLabelText("Card name");
    expect(screen.getByLabelText("DP")).toBeTruthy();
    clickButton("Tamer");
    expect(screen.queryByLabelText("DP")).toBeNull();
    expect(screen.queryByLabelText("Level")).toBeNull();
    expect(screen.getByLabelText("Play cost")).toBeTruthy();
    clickButton("Digi-Egg");
    expect(screen.queryByLabelText("Play cost")).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>("Level").value).toBe("2");
  });

  it("gives a new card the next number and saves a card without effect text without a script", async () => {
    const { requests, savedCards } = openCardEditor({ set: createOwnSet() });
    await screen.findByLabelText("Card name");
    type("Card name", "Fathomon");
    expect(screen.queryByText("Manual")).toBeNull();
    openStep(/Effects/);
    expect(screen.getByText("Runs automatically: no effect text")).toBeTruthy();
    clickButton("Save card");
    expect(await screen.findByText("Saved")).toBeTruthy();
    expect(savedCards[0]).toMatchObject({ facts: { name: "Fathomon" }, script: null, artMode: "none" });
    expect(requests.some((request) => request.endsWith("script-suggestions"))).toBe(false);
    expect(window.location.pathname).toMatch(/3$/);
  });

  it("asks for the name before it saves", async () => {
    const { savedCards } = openCardEditor({ set: createOwnSet() });
    await screen.findByLabelText("Card name");
    clickButton("Save card");
    expect(await screen.findByText("Enter a name for the card.")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Card name"));
    expect(savedCards).toEqual([]);
  });
});

describe("card effects", () => {
  it("asks the author to confirm an understood text and then saves the script", async () => {
    const { savedCards, navigate } = openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: () => createSuggestion({ script: DRAW_SCRIPT }),
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    expect(await screen.findByText("Understood")).toBeTruthy();
    expect(screen.getByText("Does Aegis do what your card says?")).toBeTruthy();
    clickButton("Yes, both say the same");
    expect(screen.getByText("Runs automatically")).toBeTruthy();
    expect(document.activeElement?.textContent).toMatch(/Runs automatically/);
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]?.script ?? "")).toEqual(JSON.parse(DRAW_SCRIPT));
    await screen.findByText("Saved");
    openStep(/Check/);
    clickButton("Test against the bot");
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(
        customCardsRoutes.play({ setId: "K7M4Q2XP", mode: CustomPlayMode.BOT.value }),
      ),
    );
  });

  it("does not save a script that the author did not confirm", async () => {
    const { savedCards } = openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: () => createSuggestion({ script: DRAW_SCRIPT }),
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Does Aegis do what your card says?");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.script).toBeNull();
  });

  it("replaces a printed clause with an official wording and reads the text again", async () => {
    const texts: (string | undefined)[] = [];
    openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: ({ effectText }) => {
        texts.push(effectText);
        return effectText === "[On Play] ＜Draw 1＞."
          ? createSuggestion({ script: DRAW_SCRIPT, clause: { text: effectText } })
          : createSuggestion({
              clause: {
                match: CustomClauseMatch.SIMILAR.value,
                cardIds: [],
                similar: [{ text: "[On Play] ＜Draw 1＞.", cardIds: ["ST1-01"] }],
              },
            });
      },
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    fireEvent.click(await screen.findByRole("button", { name: /^Use this wording/ }));
    expect(await screen.findByText("Does Aegis do what your card says?", {}, { timeout: 4_000 })).toBeTruthy();
    expect(texts).toEqual(["[On Play] Draw 1.", "[On Play] ＜Draw 1＞."]);
  });

  it("lets the author keep a card Manual when Aegis does not understand the text", async () => {
    const { savedCards } = openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: () => createSuggestion({ clause: { match: CustomClauseMatch.NONE.value, cardIds: [] } }),
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    fireEvent.click(await screen.findByRole("button", { name: "Keep it Manual" }));
    expect(screen.getByText(/only on a private manual table/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Build this effect" })).toBeNull();
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.script).toBeNull();
    openStep(/Check/);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Test against the bot" }).disabled).toBe(true);
  });

  it("changes the script from a value in the readback and asks for confirmation again", async () => {
    const { savedCards } = openCardEditor({
      set: createSetWithScript(DRAW_SCRIPT),
      cardNumber: 1,
      suggest: suggestDraw,
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    expect(screen.getByText("Runs automatically")).toBeTruthy();
    await openSentence(/Draw 1/);
    clickButton("Change: 1");
    const sheet = screen.getByRole("dialog", { name: "Cards to draw" });
    await waitFor(() => expect(document.activeElement).toBe(within(sheet).getByRole("textbox")));
    clickButton("More: Cards to draw");
    clickButton("Use this value");
    const value = await screen.findByRole("button", { name: "Change: 2" });
    expect(document.activeElement).toBe(value);
    clickButton("Yes, both say the same");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]?.script ?? "")).toMatchObject({ effects: [{ actions: [{ amount: 2 }] }] });
  });

  it("builds an effect in the row of the sentence that Aegis does not understand", async () => {
    openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: () =>
        createSuggestion({
          clause: { text: "[On Play] Everyone sings.", match: CustomClauseMatch.NONE.value, cardIds: [] },
        }),
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    expect(await screen.findByText("Aegis does not understand this sentence")).toBeTruthy();
    clickButton("Build this effect");
    expect(screen.getByText("Aegis does nothing yet")).toBeTruthy();
    expect(getConfirmButton().disabled).toBe(true);
    await chooseInMenu({ sentence: /^More: .*Everyone sings/, action: "Add a limit" });
    clickButton("Add an action");
    clickButton(/^Draw cards/);
    const row = screen.getAllByRole("listitem").find((item) => item.textContent?.includes("Everyone sings"));
    expect(row?.textContent).toMatch(/You built this effect.*When this card is played.*Once per turn.*Draw 1 card/i);
    expect(getConfirmButton().disabled).toBe(false);
  });

  it("shows and keeps the effects of the understood sentences when another sentence is unknown", async () => {
    openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: () => {
        const { script, clauses } = createSuggestion({ script: DRAW_SCRIPT });
        const unknown = createSuggestion({
          clause: { text: "Everyone sings.", match: CustomClauseMatch.NONE.value, cardIds: [] },
        });
        return { script, isComplete: false, clauses: [...clauses, ...unknown.clauses] };
      },
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    expect(await screen.findByText("Aegis understands 1 of 2 sentences")).toBeTruthy();
    await openSentence(/Draw 1/);
    clickButton("Change: 1");
    clickButton("More: Cards to draw");
    clickButton("Use this value");
    expect(getConfirmButton().disabled).toBe(true);
    expect(screen.getByText("1 of 2 sentences has no finished effect")).toBeTruthy();
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toMatch(/Draw 2 cards/);
    expect(screen.getByRole("button", { name: "Build this effect" })).toBeTruthy();
  });

  it("lets the author remove the sentence that blocks the confirmation, and undo it", async () => {
    const { savedCards } = openCardEditor({ set: createOwnSet(), cardNumber: 1, suggest: suggestWithSong });
    await screen.findByLabelText("Card name");
    type("Effect", "[On Play] Draw 1. Everyone sings.");
    openStep(/Effects/);
    expect(await screen.findByText("Aegis understands 1 of 2 sentences")).toBeTruthy();
    const confirm = getConfirmButton();
    expect(confirm.disabled).toBe(true);
    expect(document.getElementById(confirm.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "1 sentence still needs an effect",
    );
    clickButton("Everyone sings.");
    expect(document.activeElement?.textContent).toMatch(/Not understood/);
    clickButton("Remove this sentence");
    expect(document.activeElement?.textContent).toMatch(/Sentence removed from the card text/);
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4_000 });
    clickButton("Undo this change");
    expect(await screen.findByText("Not understood", {}, { timeout: 4_000 })).toBeTruthy();
    clickButton("Remove this sentence");
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4_000 });
    clickButton("Yes, both say the same");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts.effectText).toBe("[On Play] Draw 1.");
    expect(savedCards[0]?.script).not.toBeNull();
  }, 15_000);

  it("removes the effects of a sentence together with the sentence", async () => {
    openCardEditor({ set: createSetWithScript(DRAW_SCRIPT), cardNumber: 1, suggest: suggestDraw });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await openSentence(/Draw 1/);
    await chooseInMenu({ sentence: /^More: .*Draw 1/, action: "Remove this sentence" });
    expect(await screen.findByText("Runs automatically: no effect text")).toBeTruthy();
    expect(screen.queryByText(/has a script but no effect text/)).toBeNull();
    clickButton("Undo this change");
    expect(await screen.findByText("Runs automatically")).toBeTruthy();
  });

  it("keeps the last valid readback while the JSON has a problem and offers the fix", async () => {
    openCardEditor({ set: createSetWithScript(DRAW_SCRIPT), cardNumber: 1 });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    clickButton("JSON (advanced)");
    type("Script JSON", DRAW_SCRIPT.replace('"OnPlay"', '"OnPlya"'));
    expect(screen.getByText("1 problem in the script")).toBeTruthy();
    expect(screen.getByText(/show the last version that worked/)).toBeTruthy();
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toMatch(/When this card is played/);
    expect(screen.getByText(/does not know this value for “trigger”/)).toBeTruthy();
    clickButton("Did you mean “OnPlay”? Use it");
    expect(screen.getByLabelText<HTMLTextAreaElement>("Script JSON").value).toBe(DRAW_SCRIPT);
    expect(screen.queryByText("1 problem in the script")).toBeNull();
  });
});

describe("card art", () => {
  const chooseFile = (bytes: number[]) =>
    fireEvent.change(screen.getByLabelText("Image file"), {
      target: { files: [new Blob([new Uint8Array(bytes)], { type: "image/png" })] },
    });

  it("explains a wrong file type and an image that stays too large", async () => {
    openCardEditor({ set: createOwnSet() });
    await screen.findByLabelText("Card name");
    openStep(/Art/);
    chooseFile([0x47, 0x49, 0x46, 0x38]);
    expect(await screen.findByText("Choose a PNG or JPEG image.")).toBeTruthy();
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
      done(new Blob([new Uint8Array(customCardLimits.imageMaxBytes + 1)], { type: "image/jpeg" })),
    );
    chooseFile([0x89, 0x50, 0x4e, 0x47]);
    expect(await screen.findByText(/too much detail to fit the size limit/)).toBeTruthy();
  });

  it("shows when the image check refuses an image", async () => {
    openCardEditor({
      set: createOwnSet(),
      answerImage: () => new Response(JSON.stringify({ error: "nsfw_image" }), { status: 422 }),
    });
    await screen.findByLabelText("Card name");
    openStep(/Art/);
    chooseFile([0x89, 0x50, 0x4e, 0x47]);
    expect(await screen.findByText("Aegis refused this image")).toBeTruthy();
  });
});

describe("unsaved work", () => {
  it("keeps the form after a failed save", async () => {
    let isBroken = true;
    openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      answerSave: () => (isBroken ? refuseRequest("not_available") : undefined),
    });
    await screen.findByLabelText("Card name");
    type("Card name", "Fathomon");
    clickButton("Save card");
    expect(await screen.findByText(/Your changes are still here/)).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Card name").value).toBe("Fathomon");
    isBroken = false;
    clickButton("Save card");
    expect(await screen.findByText("Saved")).toBeTruthy();
  });

  it("asks before it leaves with unsaved changes", async () => {
    const { navigate } = openCardEditor({ set: createOwnSet(), cardNumber: 1 });
    await screen.findByLabelText("Card name");
    type("Card name", "Fathomon");
    fireEvent.click(screen.getByRole("link", { name: "Tidebreak Relay" }));
    expect(navigate).not.toHaveBeenCalled();
    clickButton("Keep editing");
    expect(screen.getByLabelText<HTMLInputElement>("Card name").value).toBe("Fathomon");
    fireEvent.click(screen.getByRole("link", { name: "Tidebreak Relay" }));
    clickButton("Leave without saving");
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setWorkspace({ setId: "K7M4Q2XP" }));
  });

  it("leaves at once when nothing changed", async () => {
    const { navigate } = openCardEditor({ set: createOwnSet(), cardNumber: 1 });
    await screen.findByLabelText("Card name");
    clickButton("Next card");
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.editCard({ setId: "K7M4Q2XP", cardNumber: 2 }));
  });
});
