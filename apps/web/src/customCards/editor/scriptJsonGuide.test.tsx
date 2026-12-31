import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

const SONG = "[Your Turn] When a card is trashed, everyone sings.";
const DRAW = "[On Play] Draw 1.";
const DRAW_EFFECT = { trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] };

const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const getScriptText = () => screen.getByLabelText<HTMLTextAreaElement>("Script JSON").value;
const getGuide = () => screen.getByText("How to use the JSON").closest("details")!;
const getExample = () => JSON.parse(getGuide().querySelector("pre")!.textContent ?? "null");

function openJsonFromOptions() {
  clickButton("Options");
  fireEvent.click(screen.getByRole("menuitem", { name: "JSON (advanced)" }));
}

type OpenCard = { text: string; suggest?: () => ReturnType<typeof createSuggestion> };

function suggestNothing(text: string) {
  return createSuggestion({ clause: { text, match: CustomClauseMatch.NONE.value, cardIds: [] } });
}

async function openEffects({ text, suggest = () => suggestNothing(text) }: OpenCard) {
  const set = createOwnSet();
  set.cards[0]!.facts.effectText = text;
  const editor = openCardEditor({ set, cardNumber: 1, suggest });
  await screen.findByLabelText("Card name");
  const steps = within(screen.getByRole("navigation", { name: "Card steps" }));
  fireEvent.click(steps.getByRole("button", { name: /Effects/ }));
  await screen.findAllByText(/^(Understood|Not understood|No effect yet)$/);
  return editor;
}

beforeEach(stubCardEditorBrowser);

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  Reflect.deleteProperty(document, "fonts");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("JSON help for a sentence that Aegis does not understand", () => {
  it("opens the guide with an example for that sentence, adds it and saves the card", async () => {
    const { savedCards } = await openEffects({ text: SONG });
    expect(screen.getByText(/You can also write this effect as JSON/)).toBeTruthy();
    clickButton("Write it as JSON");
    expect(getGuide().open).toBe(true);
    expect(document.activeElement?.textContent).toBe("How to use the JSON");
    expect(within(getGuide()).getAllByRole("listitem")).toHaveLength(5);
    fireEvent.change(screen.getByLabelText(/^Example action/), { target: { value: "GainMemory" } });
    expect(getExample()).toMatchObject({
      effects: [{ trigger: "YourTurn", description: SONG, actions: [{ kind: "GainMemory" }] }],
    });
    const example = getExample();
    clickButton("Add this example to the script");
    expect(JSON.parse(getScriptText())).toEqual(example);
    expect(screen.getByText("You built this effect")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add this example to the script" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Write it as JSON" })).toBeNull();
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]?.script ?? "null")).toEqual(example);
  });

  it("keeps the effects that Aegis understands when the example is added", async () => {
    const understood = createSuggestion({ script: JSON.stringify({ effects: [DRAW_EFFECT] }), clause: { text: DRAW } });
    const suggestion = {
      ...understood,
      isComplete: false,
      clauses: [...understood.clauses, ...suggestNothing(SONG).clauses],
    };
    await openEffects({ text: `${DRAW}\n${SONG}`, suggest: () => suggestion });
    openJsonFromOptions();
    expect(getGuide().open).toBe(true);
    clickButton("Add this example to the script");
    expect(JSON.parse(getScriptText()).effects).toMatchObject([DRAW_EFFECT, { description: SONG }]);
  });

  it("leaves the guide closed and offers no example to add when every sentence is understood", async () => {
    const script = JSON.stringify({ effects: [DRAW_EFFECT] });
    await openEffects({ text: DRAW, suggest: () => createSuggestion({ script }) });
    expect(screen.queryByRole("button", { name: "Write it as JSON" })).toBeNull();
    openJsonFromOptions();
    expect(getGuide().open).toBe(false);
    expect(within(getGuide()).queryByText("Add this example to the script")).toBeNull();
  });

  it("writes a line that sets a requirement in its own list and saves the card", async () => {
    const { savedCards } = await openEffects({ text: "[DigiXros -2] 2 singing cards" });
    clickButton("Write it as JSON");
    expect(within(getGuide()).getByText(/“digiXrosRequirement”, next to “effects”/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Example action/)).toBeNull();
    const example = getExample();
    expect(example).toMatchObject({ digiXrosRequirement: [{ count: 2 }] });
    clickButton("Add this example to the script");
    expect(JSON.parse(getScriptText())).toMatchObject(example);
    expect(screen.getByText("You built this effect")).toBeTruthy();
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]?.script ?? "null")).toMatchObject(example);
  });

  it("keeps the requirement that Aegis understands apart from the one the author writes", async () => {
    const digivolve = { digivolutionRequirement: [{ namesExact: ["Agumon"], cost: 3, isAlternate: true }] };
    const understood = createSuggestion({
      script: JSON.stringify({ effects: [], ...digivolve }),
      clause: {
        text: "[Digivolve] [Agumon]: Cost 3",
        effectCount: 0,
        requirementCounts: { digivolutionRequirement: 1 },
      },
    });
    const line = "[Digivolve] Any singing card: Cost 4";
    const suggestion = {
      ...understood,
      isComplete: false,
      clauses: [...understood.clauses, ...suggestNothing(line).clauses],
    };
    await openEffects({ text: `[Digivolve] [Agumon]: Cost 3\n${line}`, suggest: () => suggestion });
    clickButton("Write it as JSON");
    clickButton("Add this example to the script");
    expect(JSON.parse(getScriptText()).digivolutionRequirement).toMatchObject([
      ...digivolve.digivolutionRequirement,
      { namesExact: ["Agumon"], cost: 4 },
    ]);
    expect(screen.getAllByText("You built this effect")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Write it as JSON" })).toBeNull();
  });
});
