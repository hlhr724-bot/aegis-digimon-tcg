// @vitest-environment jsdom
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

const SENTENCE = "[On Play] Sing a song.";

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
  await screen.findByRole("button", { name: "Resolve by hand" });
  return { ...editor, steps };
}

function chooseOnPlay() {
  clickButton("Resolve by hand");
  const dialog = screen.getByRole("dialog", { name: "When do you resolve this sentence?" });
  expect(within(dialog).queryByRole("button", { name: /^While this/ })).toBeNull();
  fireEvent.click(within(dialog).getAllByRole("button", { name: /played|On Play/i })[0]!);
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
  it("saves a sentence the player resolves by hand and counts it in the check step", async () => {
    const { savedCards, steps } = await openUnknownSentence();
    chooseOnPlay();
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toMatch(/you resolve this sentence by hand/i);
    clickButton("Yes, both say the same");
    fireEvent.click(steps.getByRole("button", { name: /Check/ }));
    expect(screen.getAllByText("By hand: 1").length).toBeGreaterThan(1);
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]?.script ?? "")).toMatchObject({
      effects: [{ trigger: "OnPlay", description: SENTENCE, actions: [{ kind: "ResolveByHand" }] }],
    });
  });

  it("saves a sentence that is printed only", async () => {
    const { savedCards } = await openUnknownSentence();
    clickButton("Printed only: never runs");
    expect(screen.getByText(/it will never run in a match/)).toBeTruthy();
    clickButton("Yes, both say the same");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]?.script ?? "")).toEqual({ effects: [], printedOnly: [SENTENCE] });
  });

  it("offers both choices again after either one is undone", async () => {
    await openUnknownSentence();
    clickButton("Printed only: never runs");
    clickButton("Undo printed only");
    chooseOnPlay();
    expect(screen.queryByRole("button", { name: "Printed only: never runs" })).toBeNull();
    clickButton("Undo");
    expect(screen.getByRole("button", { name: "Resolve by hand" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Printed only: never runs" })).toBeTruthy();
  });
});
