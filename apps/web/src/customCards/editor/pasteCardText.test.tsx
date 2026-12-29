// @vitest-environment jsdom
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { parseCommunityCardText } from "@aegis/shared/customCards/import/parseCommunityCardText";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pasteCardExamples } from "@/customCards/editor/details/pasteCardExamples";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

const CARD_TEXT = `Tell me what you think
(4)🟡 Lexamon 3000
1🟡
Lv. 3 Stnd./Appmon | Life | Dictionary/Tidefolk
[On Play] <Draw 1>.

Inherited Effect:
[Your Turn] This Digimon gets +1000 DP.`;

const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

function createSetWithFacts(facts: Partial<CustomCardFacts>): OwnCustomSet {
  const set = createOwnSet();
  return { ...set, cards: set.cards.map((card) => ({ ...card, facts: { ...card.facts, ...facts } })) };
}

async function pasteCard(text: string) {
  await screen.findByLabelText("Card name");
  clickButton("Paste card text");
  const dialog = within(screen.getByRole("dialog", { name: "Paste card text" }));
  fireEvent.change(dialog.getByLabelText("Text of one card"), { target: { value: text } });
  return dialog;
}

beforeEach(stubCardEditorBrowser);

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  Reflect.deleteProperty(document, "fonts");
  Reflect.deleteProperty(navigator, "clipboard");
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Pasting a card text in the Details step", () => {
  it("previews the fields and the lines not placed, then fills and saves the draft", async () => {
    const { savedCards } = openCardEditor({ set: createOwnSet() });
    const dialog = await pasteCard(CARD_TEXT);
    const filled = within(dialog.getByRole("region", { name: "Aegis fills in" }));
    expect(filled.getByText("Card name").nextElementSibling?.textContent).toBe("Lexamon");
    expect(filled.getByText("Digivolution costs").nextElementSibling?.textContent).toBe("Yellow Lv.2: 1");
    const unplaced = within(dialog.getByRole("region", { name: "Text that Aegis did not place" }));
    expect(unplaced.getAllByRole("listitem").map(({ textContent }) => textContent)).toEqual(["Tell me what you think"]);
    expect(screen.getByLabelText<HTMLInputElement>("Card name").value).toBe("");

    clickButton("Fill in the card");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>("Card name").value).toBe("Lexamon");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts).toMatchObject({
      name: "Lexamon",
      kind: CardKind.Digimon,
      colors: [CardColor.Yellow],
      playCost: 4,
      dp: 3000,
      evoCosts: [{ color: CardColor.Yellow, level: 2, memoryCost: 1 }],
      secondForm: "Appmon",
      effectText: "[On Play] <Draw 1>.",
      inheritedEffectText: "[Your Turn] This Digimon gets +1000 DP.",
    });
  });

  it("names only the filled fields that the paste changes", async () => {
    openCardEditor({
      set: createSetWithFacts({
        name: "Old name",
        kind: CardKind.Digimon,
        colors: [CardColor.Yellow],
        level: 3,
        playCost: 4,
        dp: 3000,
        evoCosts: [],
        form: undefined,
        attributes: [],
        types: [],
        effectText: "[On Play] Old effect.",
        inheritedEffectText: undefined,
      }),
      cardNumber: 1,
    });
    const dialog = await pasteCard(CARD_TEXT);
    const notice = dialog.getByText("This replaces what the card has now").parentElement;
    expect(notice?.textContent).toBe("This replaces what the card has nowCard name, Effect");
  });

  it.each(Object.values(pasteCardExamples))(
    "copies an example $kind that Aegis reads completely, and hides it once a card is read",
    async ({ kind, text }) => {
      const writeText = vi.fn<Clipboard["writeText"]>().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
      openCardEditor({ set: createOwnSet() });
      const dialog = await pasteCard("");
      const example = within(dialog.getByRole("figure"));
      fireEvent.click(example.getByRole("button", { name: kind }));
      fireEvent.click(example.getByRole("button", { name: "Copy" }));
      expect(await example.findByRole("button", { name: "Copied!" })).toBeTruthy();
      expect(example.getByRole("status").textContent).toBe("Copied!");
      expect(writeText).toHaveBeenCalledExactlyOnceWith(text);
      expect(parseCommunityCardText(text)).toMatchObject({ facts: { kind: CardKind[kind] }, unplacedLines: [] });

      fireEvent.change(dialog.getByLabelText("Text of one card"), { target: { value: text } });
      expect(dialog.queryByRole("figure")).toBeNull();
      expect(dialog.getByRole("region", { name: "Aegis fills in" })).toBeTruthy();
    },
  );

  it("fills the text with the example without a clipboard, and never over the author's text", async () => {
    openCardEditor({ set: createOwnSet() });
    const dialog = await pasteCard("my own notes");
    expect(dialog.getByRole("figure")).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Copy" })).toBeNull();
    expect(dialog.queryByRole("button", { name: "Use this example" })).toBeNull();

    const textarea = dialog.getByLabelText<HTMLTextAreaElement>("Text of one card");
    fireEvent.change(textarea, { target: { value: "" } });
    fireEvent.click(dialog.getByRole("button", { name: "Use this example" }));
    expect(textarea.value).toBe(pasteCardExamples.Digimon.text);
    expect(document.activeElement).toBe(textarea);
    expect(dialog.getByRole("region", { name: "Aegis fills in" })).toBeTruthy();
  });

  it("selects the shown example and says so when the browser refuses the copy", async () => {
    const scrollIntoView = vi.fn<Element["scrollIntoView"]>();
    Element.prototype.scrollIntoView = scrollIntoView;
    const writeText = vi.fn<Clipboard["writeText"]>().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    openCardEditor({ set: createOwnSet() });
    const dialog = await pasteCard("");
    fireEvent.click(dialog.getByRole("button", { name: "Tamer" }));
    fireEvent.click(dialog.getByRole("button", { name: "Copy" }));
    expect(await dialog.findByText(/Aegis could not copy the text/)).toBeTruthy();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
    expect(window.getSelection()?.toString()).toBe(pasteCardExamples.Tamer.text.replaceAll("\n", ""));
    expect(dialog.queryByRole("button", { name: "Copied!" })).toBeNull();
  });

  it("turns off a link side that would hide the pasted inherited text", async () => {
    openCardEditor({
      set: createSetWithFacts({ linkDp: 3000, linkRequirementText: "[Link] [Appmon] trait: Cost 1" }),
      cardNumber: 1,
    });
    const dialog = await pasteCard(CARD_TEXT);
    expect(dialog.getByText(/Link DP, Link requirement/)).toBeTruthy();
    clickButton("Fill in the card");
    expect(screen.queryByLabelText("Link requirement")).toBeNull();
    expect(screen.getByLabelText<HTMLTextAreaElement>("Inherited effect").value).toContain("+1000 DP");
  });

  it("refuses a text in another format and keeps the draft on cancel", async () => {
    openCardEditor({ set: createSetWithFacts({ name: "Old name" }), cardNumber: 1 });
    const dialog = await pasteCard("Lv.6 - Tidelordmon\nPlay Cost: 12");
    expect(dialog.getByText("Aegis cannot read this text. Use the format in the example below.")).toBeTruthy();
    expect(dialog.getByRole<HTMLButtonElement>("button", { name: "Fill in the card" }).disabled).toBe(true);
    fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText<HTMLInputElement>("Card name").value).toBe("Old name");
  });
});
