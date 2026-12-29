// @vitest-environment jsdom
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

const SENTENCE = "[On Play] Draw 1.";

const clickButton = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

async function openUnknownSentence() {
  const editor = openCardEditor({
    set: createOwnSet(),
    cardNumber: 1,
    suggest: () =>
      createSuggestion({
        clause: { text: SENTENCE, match: CustomClauseMatch.NONE.value, cardIds: [], similar: [] },
      }),
  });
  await screen.findByLabelText("Card name");
  const steps = within(screen.getByRole("navigation", { name: "Card steps" }));
  fireEvent.click(steps.getByRole("button", { name: /Effects/ }));
  await screen.findByRole("button", { name: "Printed only: never runs" });
  return { ...editor, steps };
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

describe("half-scripted sentences in the card editor", () => {
  it("saves a sentence that is printed only", async () => {
    const { savedCards, steps } = await openUnknownSentence();
    clickButton("Printed only: never runs");
    expect(screen.getByText(/it will never run in a match/)).toBeTruthy();
    clickButton("Confirm effects");
    fireEvent.click(steps.getByRole("button", { name: /Check/ }));
    expect(screen.getAllByText("Printed only: 1").length).toBeGreaterThan(1);
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]?.script ?? "")).toEqual({
      effects: [],
      printedOnlyClauses: [{ section: CustomTextSection.EFFECT.value, text: SENTENCE, occurrence: 0 }],
    });
  });

  it("leaves matching main text editable when the inherited sentence is printed only", async () => {
    const set = createOwnSet();
    set.cards[0]!.facts.inheritedEffectText = SENTENCE;
    const suggestion = createSuggestion({
      clause: { text: SENTENCE, match: CustomClauseMatch.NONE.value, cardIds: [], similar: [] },
    });
    const main = suggestion.clauses[0]!;
    openCardEditor({
      set,
      cardNumber: 1,
      suggest: () => ({ ...suggestion, clauses: [main, { ...main, section: CustomTextSection.INHERITED.value }] }),
    });
    await screen.findByLabelText("Card name");
    const steps = within(screen.getByRole("navigation", { name: "Card steps" }));
    fireEvent.click(steps.getByRole("button", { name: /Effects/ }));
    const buttons = await screen.findAllByRole("button", { name: "Printed only: never runs" });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[1]!);
    expect(await screen.findByRole("button", { name: "Undo printed only" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Printed only: never runs" })).toBeTruthy();
    clickButton("Undo printed only");
    expect(screen.getAllByRole("button", { name: "Printed only: never runs" })).toHaveLength(2);
  });

  it("offers every way forward again after printed only is undone", async () => {
    await openUnknownSentence();
    clickButton("Printed only: never runs");
    expect(screen.queryByRole("button", { name: "Add an action" })).toBeNull();
    clickButton("Undo printed only");
    for (const name of ["Add an action", "Printed only: never runs", "Remove this sentence"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
  });
});
