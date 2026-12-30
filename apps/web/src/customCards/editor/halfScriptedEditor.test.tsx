import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { PrintedOnlyClause } from "@aegis/shared/customCards/PrintedOnlyClause";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { suggestPrintedLines } from "@/customCards/editor/testkit/suggestPrintedLines";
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

const MEMORY = "[On Play] Gain 1 memory.";
const STRONGER = "[On Play] Draw 2.";

type SavedMarks = { printedOnly?: string[]; printedOnlyClauses?: PrintedOnlyClause[] };
type MarkedCard = { lines: string[]; active: string[]; marks: SavedMarks };

function markCopy(text: string, occurrence: number): SavedMarks {
  return { printedOnlyClauses: [{ section: CustomTextSection.EFFECT.value, text, occurrence }] };
}

async function openMarkedCard({ lines, active, marks }: MarkedCard) {
  const set = createOwnSet();
  const { script } = suggestPrintedLines({ effectText: active.join("\n") });
  set.cards[0]!.facts.effectText = lines.join("\n");
  set.cards[0]!.script = JSON.stringify({ ...JSON.parse(script), ...marks });
  const editor = openCardEditor({ set, cardNumber: 1, suggest: suggestPrintedLines });
  await screen.findByLabelText("Card name");
  fireEvent.click(
    within(screen.getByRole("navigation", { name: "Card steps" })).getByRole("button", { name: /Effects/ }),
  );
  await screen.findAllByRole("button", { name: "Edit sentence" });
  return editor;
}

type SentenceEdit = { index: number; text: string };

function editSentence({ index, text }: SentenceEdit) {
  fireEvent.click(screen.getAllByRole("button", { name: "Edit sentence" })[index]!);
  const dialog = within(screen.getByRole("dialog", { name: "Edit sentence" }));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(dialog.getByRole("button", { name: "Apply changes" }));
}

async function saveConfirmed({ savedCards }: Awaited<ReturnType<typeof openMarkedCard>>) {
  const getConfirm = () => screen.getByRole<HTMLButtonElement>("button", { name: "Confirm effects" });
  await waitFor(() => expect(getConfirm().disabled).toBe(false), { timeout: 4000 });
  clickButton("Confirm effects");
  clickButton("Save card");
  await waitFor(() => expect(savedCards).toHaveLength(1));
  const { facts, script } = savedCards[0]!;
  return { lines: facts.effectText!.split("\n"), script: JSON.parse(script!) };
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

  it("keeps the second copy printed only when the first copy is reworded", async () => {
    const editor = await openMarkedCard({
      lines: [SENTENCE, SENTENCE, MEMORY],
      active: [SENTENCE, MEMORY],
      marks: markCopy(SENTENCE, 1),
    });
    editSentence({ index: 0, text: STRONGER });
    const saved = await saveConfirmed(editor);
    expect(saved.lines).toEqual([STRONGER, SENTENCE, MEMORY]);
    expect(saved.script).toEqual({
      ...JSON.parse(suggestPrintedLines({ effectText: STRONGER + "\n" + MEMORY }).script),
      ...markCopy(SENTENCE, 0),
    });
  });

  it.each([
    { format: "current", marks: markCopy(SENTENCE, 0) },
    { format: "legacy", marks: { printedOnly: [SENTENCE] } },
  ])(
    "keeps the later copy printed only when an earlier sentence becomes the same ($format marks)",
    async ({ marks }) => {
      const editor = await openMarkedCard({ lines: [MEMORY, SENTENCE, STRONGER], active: [MEMORY, STRONGER], marks });
      editSentence({ index: 0, text: SENTENCE });
      const saved = await saveConfirmed(editor);
      expect(saved.lines).toEqual([SENTENCE, SENTENCE, STRONGER]);
      expect(saved.script).toEqual({
        ...JSON.parse(suggestPrintedLines({ effectText: SENTENCE + "\n" + STRONGER }).script),
        ...markCopy(SENTENCE, 1),
      });
    },
  );

  it.each([
    { copy: SENTENCE, before: 1, after: 0 },
    { copy: STRONGER, before: 0, after: 1 },
  ])(
    "moves the mark of $copy when a changed value rewrites the sentence before it",
    async ({ copy, before, after }) => {
      const editor = await openMarkedCard({
        lines: [SENTENCE, copy],
        active: [SENTENCE],
        marks: markCopy(copy, before),
      });
      clickButton(/^Understood/);
      clickButton("Change: 1");
      clickButton("More: Cards to draw");
      clickButton("Use this value");
      const saved = await saveConfirmed(editor);
      expect(saved.lines).toEqual([STRONGER, copy]);
      expect(saved.script).toMatchObject({ effects: [{ actions: [{ amount: 2 }] }], ...markCopy(copy, after) });
    },
  );
});
