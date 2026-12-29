// @vitest-environment jsdom
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { parseCommunityCardText } from "@aegis/shared/customCards/import/parseCommunityCardText";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

  it("shows an example of the format that the author can copy, until a card is read", async () => {
    const writeText = vi.fn<Clipboard["writeText"]>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    openCardEditor({ set: createOwnSet() });
    await screen.findByLabelText("Card name");
    clickButton("Paste card text");
    const dialog = within(screen.getByRole("dialog", { name: "Paste card text" }));
    const example = within(dialog.getByRole("figure", { name: "Example of the format" }));
    expect(example.getByText("Play cost · Colors · Card name · DP")).toBeTruthy();

    fireEvent.click(example.getByRole("button", { name: "Copy" }));
    expect(await example.findByRole("button", { name: "Copied!" })).toBeTruthy();
    const copied = writeText.mock.calls[0]?.[0] ?? "";
    expect(parseCommunityCardText(copied)).toMatchObject({
      facts: { name: "Lexamon", playCost: 3, inheritedEffectText: "[Your Turn] This Digimon gets +1000 DP." },
      unplacedLines: [],
    });

    fireEvent.change(dialog.getByLabelText("Text of one card"), { target: { value: copied } });
    expect(dialog.queryByRole("figure")).toBeNull();
    expect(dialog.getByRole("region", { name: "Aegis fills in" })).toBeTruthy();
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
    expect(dialog.getByText(/This text is not in the format that Aegis reads/)).toBeTruthy();
    expect(dialog.getByRole<HTMLButtonElement>("button", { name: "Fill in the card" }).disabled).toBe(true);
    fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText<HTMLInputElement>("Card name").value).toBe("Old name");
  });
});
