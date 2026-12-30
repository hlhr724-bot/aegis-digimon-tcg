import { cardImageUrls } from "@aegis/shared/cards/images";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { suggestPrintedLines } from "@/customCards/editor/testkit/suggestPrintedLines";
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
  const ordered = effectText.startsWith("Everyone sings.")
    ? [...song.clauses, ...clauses]
    : [...clauses, ...song.clauses];
  return { script, isComplete: !hasSong, clauses: hasSong ? ordered : clauses };
}

function createSetWithScript(script: string): OwnCustomSet {
  const set = createOwnSet();
  return { ...set, cards: set.cards.map((card) => ({ ...card, script })) };
}

const fromMournmon = "[Digivolve] [Mournmon]: Cost 3";
const fromMistmon = "[Digivolve] [Mistmon]: Cost 2";
const knownEffect = "Use the effect Aegis knows";

function suggestDigivolutions({ effectText = "" }: Record<string, string>) {
  const rules: string[] = effectText.split("\n").filter((line) => line === fromMournmon || line === fromMistmon);
  const digivolutionRequirement = rules.map((text) => ({
    namesExact: [text === fromMournmon ? "Mournmon" : "Mistmon"],
    isAlternate: true,
    cost: text === fromMournmon ? 3 : 2,
  }));
  const effects = effectText.includes("[On Play]")
    ? [{ trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }]
    : [];
  return {
    script: JSON.stringify({ effects, digivolutionRequirement }),
    isComplete: true,
    clauses: effectText.split("\n").map(
      (text) =>
        createSuggestion({
          clause: {
            text,
            effectCount: rules.includes(text) ? 0 : 1,
            requirementCounts: rules.includes(text) ? { digivolutionRequirement: 1 } : undefined,
          },
        }).clauses[0]!,
    ),
  };
}

async function openSavedRule() {
  const set = createOwnSet();
  set.cards[0]!.facts.effectText = fromMournmon;
  set.cards[0]!.script = suggestDigivolutions({ effectText: fromMournmon }).script;
  const editor = openCardEditor({ set, cardNumber: 1, suggest: suggestDigivolutions });
  await screen.findByLabelText("Card name");
  openStep(/Effects/);
  await screen.findByRole("button", { name: "Change: 3" });
  return editor;
}

type SentenceInput = { label: string; text: string };
function submitSentence({ label, text }: SentenceInput) {
  clickButton(label);
  const dialog = within(screen.getByRole("dialog", { name: label }));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(dialog.getByRole("button", { name: label === "Add sentence" ? label : "Apply changes" }));
}

type SentenceEdit = { index: number; text: string };

function editSentenceAt({ index, text }: SentenceEdit) {
  fireEvent.click(screen.getAllByRole("button", { name: "Edit sentence" })[index]!);
  const dialog = within(screen.getByRole("dialog", { name: "Edit sentence" }));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(dialog.getByRole("button", { name: "Apply changes" }));
}

function selectEffectOption(name: string) {
  clickButton("Options");
  fireEvent.click(screen.getByRole("menuitem", { name }));
}

const suggestDraw = () => createSuggestion({ script: DRAW_SCRIPT });

type ClearedText = { isReopened: boolean; suggest?: Parameters<typeof openCardEditor>[0]["suggest"] };

async function clearEffectText({ isReopened, suggest = suggestPrintedLines }: ClearedText) {
  const set = createSetWithScript(DRAW_SCRIPT);
  const editor = openCardEditor({ set, cardNumber: 1, suggest });
  await screen.findByLabelText("Card name");
  type("Effect", "");
  if (!isReopened) {
    openStep(/Effects/);
    return editor;
  }
  clickButton("Save card");
  await screen.findByText("Saved");
  cleanup();
  set.cards[0] = { ...set.cards[0]!, ...editor.savedCards[0]! };
  const reopened = openCardEditor({ set, cardNumber: 1, suggest });
  await screen.findByLabelText("Card name");
  openStep(/Effects/);
  return reopened;
}

type PausedAction = { effectText: string; index: number };

type PrintedCard = { effectText: string; suggest?: ClearedText["suggest"] };

async function openPrintedCard({ effectText, suggest = suggestPrintedLines }: PrintedCard) {
  const set = createOwnSet();
  set.cards[0]!.facts.effectText = effectText;
  set.cards[0]!.script = suggestPrintedLines({ effectText }).script;
  const editor = openCardEditor({ set, cardNumber: 1, suggest });
  await screen.findByLabelText("Card name");
  openStep(/Effects/);
  await screen.findAllByRole("button", { name: "Edit sentence" });
  return editor;
}

async function openPausedAction({ effectText, index }: PausedAction) {
  const editor = await openPrintedCard({ effectText });
  for (const toggle of screen.getAllByRole("button", { name: /^Understood/ })) {
    fireEvent.click(toggle);
  }
  selectEffectOption("Pause text updates");
  fireEvent.click(screen.getAllByRole("button", { name: "Change: 1" })[index]!);
  fireEvent.click(await screen.findByRole("button", { name: "More: Cards to draw" }));
  clickButton("Use this value");
  return editor;
}

async function saveConfirmed(editor: ReturnType<typeof openCardEditor>) {
  await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
  clickButton("Confirm effects");
  clickButton("Save card");
  await waitFor(() => expect(editor.savedCards).toHaveLength(1));
  return editor.savedCards[0]!;
}

const getConfirmButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Confirm effects" });

function isBelowEffects(text: string): boolean {
  const position = screen.getByRole("region", { name: "Effect" }).compareDocumentPosition(screen.getByText(text));
  return (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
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

  it("sends the revision of the last successful save on every edit", async () => {
    const set = createOwnSet();
    const { savedCards } = openCardEditor({ set, cardNumber: 1 });
    await screen.findByLabelText("Card name");
    type("Card name", "First revision");
    clickButton("Save card");
    await screen.findByText("Saved");
    expect(savedCards[0]).toMatchObject({ expectedUpdatedAt: set.cards[0]!.updatedAt, expectedSetCode: set.setCode });
    type("Card name", "Next revision");
    clickButton("Save card");
    await waitFor(() => expect(savedCards[1]?.expectedUpdatedAt).toBe(1));
  });

  it.each([
    { keep: fromMistmon, onFirstStep: false, hasAction: false, hasRule: true },
    { keep: "[On Play] Draw 1.", onFirstStep: false, hasAction: true, hasRule: false },
    { keep: fromMournmon, onFirstStep: false, hasAction: false, hasRule: true },
    { keep: fromMistmon, onFirstStep: true, hasAction: false, hasRule: true },
  ])(
    "removes unprinted behavior when keeping $keep in raw text (first step $onFirstStep)",
    async ({ keep, onFirstStep, hasAction, hasRule }) => {
      const set = createOwnSet();
      const effectText = [fromMournmon, fromMistmon, "[On Play] Draw 1."].join("\n");
      set.cards[0]!.facts.effectText = effectText;
      set.cards[0]!.script = suggestDigivolutions({ effectText }).script;
      const { savedCards } = openCardEditor({ set, cardNumber: 1, suggest: suggestDigivolutions });
      await screen.findByLabelText("Card name");
      if (!onFirstStep) {
        openStep(/Effects/);
        await screen.findAllByRole("button", { name: "Edit sentence" });
        selectEffectOption("Edit the text");
      }
      const input = screen.getByRole("textbox", { name: "Effect" });
      fireEvent.change(input, { target: { value: fromMournmon + "\n" + fromMistmon } });
      fireEvent.change(input, { target: { value: keep } });
      if (onFirstStep) {
        openStep(/Effects/);
      } else {
        clickButton("Close the text");
      }
      await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
      clickButton("Confirm effects");
      clickButton("Save card");
      await waitFor(() => expect(savedCards).toHaveLength(1));
      const saved = JSON.parse(savedCards[0]!.script!);
      expect(saved.effects).toHaveLength(hasAction ? 1 : 0);
      expect(saved.digivolutionRequirement ?? []).toEqual(
        hasRule
          ? [
              {
                namesExact: [keep === fromMournmon ? "Mournmon" : "Mistmon"],
                isAlternate: true,
                cost: keep === fromMournmon ? 3 : 2,
              },
            ]
          : [],
      );
    },
  );

  it.each([
    { wording: "[When Attacking] Draw 2.", trigger: "WhenAttacking" },
    { wording: "[On Play] Draw 2.", trigger: "OnPlay" },
  ])("replaces the saved action when changing a sentence to $wording", async ({ wording, trigger }) => {
    const { savedCards } = openCardEditor({
      set: createSetWithScript(DRAW_SCRIPT),
      cardNumber: 1,
      suggest: ({ effectText }) =>
        effectText === wording
          ? createSuggestion({
              clause: { text: wording },
              script: JSON.stringify({
                effects: [{ trigger, actions: [{ kind: "Draw", controller: "mine", amount: 2 }] }],
              }),
            })
          : suggestDraw(),
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByRole("button", { name: "Edit sentence" });
    submitSentence({ label: "Edit sentence", text: wording });
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts.effectText).toBe(wording);
    expect(JSON.parse(savedCards[0]!.script!)).toMatchObject({ effects: [{ trigger, actions: [{ amount: 2 }] }] });
  });

  it.each([false, true])(
    "undo restores the preceding sentence and its action after two edits (raw text %s)",
    async (raw) => {
      const editor = openCardEditor({
        set: createSetWithScript(DRAW_SCRIPT),
        cardNumber: 1,
        suggest: suggestPrintedLines,
      });
      await screen.findByLabelText("Card name");
      openStep(/Effects/);
      await screen.findByRole("button", { name: "Edit sentence" });
      if (raw) {
        selectEffectOption("Edit the text");
      }
      for (const text of ["[On Play] Draw 2.", "[When Attacking] Draw 2."]) {
        if (raw) {
          fireEvent.change(screen.getByRole("textbox", { name: "Effect" }), { target: { value: text } });
        } else {
          submitSentence({ label: "Edit sentence", text });
        }
        await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
      }
      clickButton("Undo");
      const saved = await saveConfirmed(editor);
      expect(saved.facts.effectText).toBe("[On Play] Draw 2.");
      expect(JSON.parse(saved.script!)).toMatchObject({
        effects: [{ trigger: "OnPlay", actions: [{ kind: "Draw", amount: 2 }] }],
      });
    },
    15000,
  );

  it("adopts the cached suggestion after restoring a sentence edited on the right", async () => {
    const editor = openCardEditor({
      set: createSetWithScript(DRAW_SCRIPT),
      cardNumber: 1,
      suggest: suggestPrintedLines,
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Understood");
    clickButton("Change: 1");
    fireEvent.click(await screen.findByRole("button", { name: "More: Cards to draw" }));
    clickButton("Use this value");
    submitSentence({ label: "Edit sentence", text: "[On Play] Draw 1." });
    const saved = await saveConfirmed(editor);
    expect(JSON.parse(saved.script!)).toEqual(JSON.parse(DRAW_SCRIPT));
  });

  it.each([0, 1])("replaces only action %i when two printed sentences match", async (index) => {
    const set = createOwnSet();
    const card = set.cards[0]!;
    const line = "[On Play] Draw 1.";
    card.facts.effectText = line + "\n" + line;
    card.script = suggestPrintedLines({ effectText: card.facts.effectText }).script;
    const editor = openCardEditor({ set, cardNumber: 1, suggest: suggestPrintedLines });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findAllByRole("button", { name: "Edit sentence" });
    editSentenceAt({ index, text: "[When Attacking] Draw 2." });
    const saved = await saveConfirmed(editor);
    expect(JSON.parse(saved.script!)).toEqual(
      JSON.parse(suggestPrintedLines({ effectText: saved.facts.effectText! }).script),
    );
  });

  it("limits paused wording changes to the action that was edited", async () => {
    const set = createOwnSet();
    const card = set.cards[0]!;
    card.facts.effectText = "[On Play] Draw 1.\n[When Attacking] Draw 1.";
    card.script = suggestPrintedLines({ effectText: card.facts.effectText }).script;
    const editor = openCardEditor({ set, cardNumber: 1, suggest: suggestPrintedLines });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    fireEvent.click(await screen.findByRole("button", { name: /Understood.*On Play/ }));
    selectEffectOption("Pause text updates");
    clickButton("Change: 1");
    fireEvent.click(await screen.findByRole("button", { name: "More: Cards to draw" }));
    clickButton("Use this value");
    editSentenceAt({ index: 0, text: "[On Play] Draw 2." });
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    editSentenceAt({ index: 1, text: "[When Attacking] Draw 2." });
    const saved = await saveConfirmed(editor);
    expect(saved.facts.effectText).toBe("[On Play] Draw 2.\n[When Attacking] Draw 2.");
    expect(JSON.parse(saved.script!).effects).toMatchObject([
      { trigger: "OnPlay", actions: [{ amount: 2 }] },
      { trigger: "WhenAttacking", actions: [{ amount: 2 }] },
    ]);
  });

  it.each([
    { first: 0, second: 1 },
    { first: 1, second: 0 },
  ])("keeps the action edited during a pause when sentence $first is reworded first", async ({ first, second }) => {
    const wordings = ["[When Moving] Draw 3.", "[On Play] Gain 2 memory."];
    const editor = await openPausedAction({ effectText: "[On Play] Draw 1.\n[On Play] Gain 1 memory.", index: 0 });
    for (const index of [first, second]) {
      editSentenceAt({ index, text: wordings[index]! });
      await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    }
    const saved = await saveConfirmed(editor);
    expect(saved.facts.effectText).toBe(wordings.join("\n"));
    expect(JSON.parse(saved.script!).effects).toEqual([
      { trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 2 }] },
      { trigger: "OnPlay", actions: [{ kind: "GainMemory", amount: 2 }] },
    ]);
  });

  it("keeps the action edited during a pause after an earlier copy of its sentence is removed", async () => {
    const line = "[On Play] Draw 1.";
    const editor = await openPausedAction({
      effectText: [line, line, "[On Play] Gain 1 memory."].join("\n"),
      index: 1,
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Remove this sentence" })[0]!);
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    editSentenceAt({ index: 0, text: "[When Moving] Draw 3." });
    const saved = await saveConfirmed(editor);
    expect(saved.facts.effectText).toBe("[When Moving] Draw 3.\n[On Play] Gain 1 memory.");
    expect(JSON.parse(saved.script!).effects).toMatchObject([
      { trigger: "OnPlay", actions: [{ kind: "Draw", amount: 2 }] },
      { trigger: "OnPlay", actions: [{ kind: "GainMemory", amount: 1 }] },
    ]);
  });

  it("keeps custom actions if the name was temporarily empty while editing the text", async () => {
    const set = createOwnSet();
    const card = set.cards[0]!;
    const effectText = fromMournmon + "\n[On Play] Draw 1.";
    card.facts.effectText = effectText;
    const original = JSON.parse(suggestDigivolutions({ effectText }).script);
    original.effects[0].actions[0].amount = 2;
    card.script = JSON.stringify(original);
    const first = openCardEditor({ set, cardNumber: 1 });
    await screen.findByLabelText("Card name");
    type("Card name", "");
    type("Effect", "[On Play] Draw 1.");
    type("Card name", "Tide");
    clickButton("Save card");
    await screen.findByText("Saved");
    cleanup();
    set.cards[0] = { ...card, ...first.savedCards[0]! };
    const reopened = openCardEditor({ set, cardNumber: 1, suggest: suggestDigivolutions });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    const saved = await saveConfirmed(reopened);
    expect(JSON.parse(saved.script!)).toEqual({ effects: original.effects });
  });

  it.each(["Mournmon", "mournmon"])(
    "removes the requirement stored for %s with its printed-only sentence",
    async (storedName) => {
      const set = createOwnSet();
      const card = set.cards[0]!;
      const effectText = fromMournmon + "\n[On Play] Draw 1.";
      card.facts.effectText = effectText;
      const original = JSON.parse(suggestDigivolutions({ effectText }).script);
      card.script = JSON.stringify({
        ...original,
        digivolutionRequirement: [{ namesExact: [storedName], isAlternate: true, cost: 3 }],
        printedOnlyClauses: [{ section: CustomTextSection.EFFECT.value, text: fromMournmon, occurrence: 0 }],
      });
      const editor = openCardEditor({ set, cardNumber: 1, suggest: suggestDigivolutions });
      await screen.findByLabelText("Card name");
      openStep(/Effects/);
      fireEvent.click(await screen.findByRole("button", { name: /Mournmon/ }));
      clickButton("Remove this sentence");
      const saved = await saveConfirmed(editor);
      expect(saved.facts.effectText).toBe("[On Play] Draw 1.");
      expect(JSON.parse(saved.script!)).toEqual({ effects: original.effects });
    },
  );

  it("remembers which rules were removed when a text edit is saved before opening Effects", async () => {
    const set = createOwnSet();
    const original = fromMournmon + "\n" + fromMistmon;
    set.cards[0]!.facts.effectText = original;
    set.cards[0]!.script = suggestDigivolutions({ effectText: original }).script;
    const first = openCardEditor({ set, cardNumber: 1 });
    await screen.findByLabelText("Card name");
    type("Effect", fromMistmon);
    clickButton("Save card");
    await screen.findByText("Saved");
    expect(first.savedCards[0]?.script).toBeNull();
    cleanup();
    set.cards[0] = { ...set.cards[0]!, ...first.savedCards[0]! };
    const reopened = openCardEditor({ set, cardNumber: 1, suggest: suggestDigivolutions });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(reopened.savedCards).toHaveLength(1));
    expect(JSON.parse(reopened.savedCards[0]!.script!).digivolutionRequirement).toEqual([
      { namesExact: ["Mistmon"], isAlternate: true, cost: 2 },
    ]);
  });

  it("adds only the selected alternate rule and preserves the first one", async () => {
    const { savedCards } = await openSavedRule();
    submitSentence({ label: "Add sentence", text: fromMistmon });
    fireEvent.click(await screen.findByRole("button", { name: knownEffect }, { timeout: 4000 }));
    expect(getConfirmButton().disabled).toBe(false);
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]!.script!)).toMatchObject({
      digivolutionRequirement: [
        { namesExact: ["Mournmon"], cost: 3 },
        { namesExact: ["Mistmon"], cost: 2 },
      ],
    });
  });

  it.each([0, 1])("keeps printed-only rule %i out of the saved script", async (index) => {
    const { savedCards } = openCardEditor({
      set: createSetWithScript(DRAW_SCRIPT),
      cardNumber: 1,
      suggest: suggestDigivolutions,
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByRole("button", { name: "Edit sentence" });
    submitSentence({ label: "Add sentence", text: fromMournmon + "\n" + fromMistmon });
    const choices = await screen.findAllByRole("button", { name: "Printed only: never runs" }, { timeout: 4000 });
    fireEvent.click(choices[index]!);
    clickButton(knownEffect);
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]!.script!)).toMatchObject({
      printedOnlyClauses: [{ text: index === 0 ? fromMournmon : fromMistmon }],
      digivolutionRequirement: [{ namesExact: [index === 0 ? "Mistmon" : "Mournmon"] }],
      effects: [{ trigger: "OnPlay" }],
    });
  });

  it("replaces the old digivolution name and cost when editing the sentence", async () => {
    const { savedCards } = await openSavedRule();
    submitSentence({ label: "Edit sentence", text: fromMistmon });
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts.effectText).toBe(fromMistmon);
    expect(JSON.parse(savedCards[0]!.script!)).toMatchObject({
      digivolutionRequirement: [{ namesExact: ["Mistmon"], cost: 2 }],
    });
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
  it("shows a recognized effect without attributing it to an official card when there is no source", async () => {
    openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: () =>
        createSuggestion({ script: DRAW_SCRIPT, clause: { match: CustomClauseMatch.COMBINED.value, cardIds: [] } }),
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    expect(await screen.findByText("Understood")).toBeTruthy();
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toContain("Draw 1 card");
    expect(screen.queryByText(/combined from official cards/i)).toBeNull();
    expect(getConfirmButton().disabled).toBe(false);
  });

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
    clickButton("Confirm effects");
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
        customCardsRoutes.play({ setId: "K7M4Q2XP", build: 4, mode: CustomPlayMode.BOT.value }),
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
    fireEvent.click(await screen.findByRole("button", { name: /^Official wordings/ }));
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
    selectEffectOption("Keep it Manual");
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
    await screen.findByText("Understood");
    clickButton("Change: 1");
    const sheet = screen.getByRole("dialog", { name: "Cards to draw" });
    await waitFor(() => expect(document.activeElement).toBe(within(sheet).getByRole("textbox")));
    clickButton("More: Cards to draw");
    clickButton("Use this value");
    const value = await screen.findByRole("button", { name: "Change: 2" });
    expect(document.activeElement).toBe(value);
    expect(screen.getByText("Text updated")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Effect" }).textContent).toContain("[On Play] Draw 2.");
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts.effectText).toBe("[On Play] Draw 2.");
    expect(JSON.parse(savedCards[0]?.script ?? "")).toMatchObject({ effects: [{ actions: [{ amount: 2 }] }] });
  });

  it("undoes each printed change together with the edited effect without asking for a new suggestion", async () => {
    const suggest = vi.fn<typeof suggestDraw>(suggestDraw);
    openCardEditor({ set: createSetWithScript(DRAW_SCRIPT), cardNumber: 1, suggest });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Understood");
    selectEffectOption("Edit the text");
    const printed = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Effect" });
    clickButton("Add a limit");
    expect(printed.value).toBe("[On Play][Once Per Turn] Draw 1.");
    clickButton("Change: 1");
    clickButton("More: Cards to draw");
    clickButton("Use this value");
    expect(printed.value).toBe("[On Play][Once Per Turn] Draw 2.");
    selectEffectOption("Keep it Manual");
    clickButton("Make it automatic");
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toContain("Draw 2 cards");
    clickButton("Undo");
    expect(printed.value).toBe("[On Play][Once Per Turn] Draw 1.");
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toContain("Draw 1 card");
    clickButton("Undo");
    expect(printed.value).toBe("[On Play] Draw 1.");
    expect(screen.getByText("Runs automatically")).toBeTruthy();
    expect(suggest).toHaveBeenCalledTimes(1);
  });

  it("removes just the opponent draw inside a trash condition and can undo and save it", async () => {
    const effectText =
      "[When Digivolving] If you have 10 or more cards in your trash, <Draw 1>. (Draw 1 card from your deck.)";
    const draw = { kind: "Draw", controller: "mine", amount: 1 };
    const condition = { kind: "zoneCount", seat: "mine", zone: "trash", op: "gte", value: 10 };
    const branch = {
      kind: "ConditionalBranch",
      condition,
      ifTrue: [draw, { kind: "Draw", controller: "opponent", amount: 2 }],
    };
    const effect = { trigger: "WhenDigivolving", actions: [branch] };
    const script = JSON.stringify({ effects: [effect] });
    const set = createSetWithScript(script);
    const { savedCards } = openCardEditor({
      set: { ...set, cards: set.cards.map((card) => ({ ...card, facts: { ...card.facts, effectText } })) },
      cardNumber: 1,
      suggest: () => createSuggestion({ script, clause: { text: effectText } }),
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Understood");
    const block = screen.getByRole("article", { name: "Effect 1" });
    const remove = () =>
      fireEvent.click(within(block).getByRole("button", { name: "Remove: Your opponent draws 2 cards" }));
    remove();
    expect(block.textContent).toContain("If your trash has at least 10 cards");
    expect(block.textContent).toContain("Draw 1 card");
    expect(block.textContent).not.toMatch(/opponent draws/);
    expect(screen.queryByText("Check the printed text")).toBeNull();
    clickButton("Undo");
    expect(block.textContent).toContain("Your opponent draws 2 cards");
    remove();
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts.effectText).toBe(effectText);
    expect(JSON.parse(savedCards[0]?.script ?? "").effects).toEqual([
      { ...effect, actions: [{ ...branch, ifTrue: [draw] }] },
    ]);
  });

  it("edits each side of a conditional independently and drops an empty alternative", async () => {
    const draw = { kind: "Draw", controller: "mine", amount: 1 };
    const branch = {
      kind: "ConditionalBranch",
      condition: { kind: "zoneCount", seat: "mine", zone: "trash", op: "gte", value: 10 },
      ifTrue: [draw],
      ifFalse: [{ kind: "Draw", controller: "opponent", amount: 2 }],
    };
    const script = JSON.stringify({ effects: [{ trigger: "OnPlay", actions: [branch] }] }, null, 2);
    openCardEditor({ set: createSetWithScript(script), cardNumber: 1, suggest: () => createSuggestion({ script }) });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Understood");
    expect(screen.getByText("Otherwise")).toBeTruthy();
    clickButton("Remove: Your opponent draws 2 cards");
    expect(screen.queryByText("Otherwise")).toBeNull();
    clickButton("Add action to this group");
    clickButton(/^Draw cards/);
    selectEffectOption("JSON (advanced)");
    const current = JSON.parse(screen.getByLabelText<HTMLTextAreaElement>("Script JSON").value);
    const [action] = current.effects[0].actions;
    expect(action.ifTrue).toEqual([draw, draw]);
    expect(action).not.toHaveProperty("ifFalse");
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
    type("Effect", "[On Play] Everyone sings.");
    openStep(/Effects/);
    fireEvent.click(await screen.findByRole("button", { name: "Add an action" }));
    expect(screen.queryByRole("article", { name: "Effect 1" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "What happens?" })).toBeTruthy();
    clickButton(/^Draw cards/);
    expect(screen.getByText("You built this effect")).toBeTruthy();
    clickButton(/\[On Play\]$/);
    expect(screen.getByRole("button", { name: /^\[When Attacking\]\s*When this card attacks/ })).toBeTruthy();
    clickButton(/^\[On Play\]/);
    clickButton("Add a limit");
    const row = screen.getByRole("region", { name: "Effect" });
    expect(row.textContent).toContain("[On Play][Once Per Turn] Everyone sings.");
    expect(row.textContent).toMatch(/Text updated.*\[On Play\].*Once per turn.*Draw 1 card/i);
    expect(getConfirmButton().disabled).toBe(false);
  });

  it("applies a matching action in one click and keeps the trigger, turn limit and words", async () => {
    const sentence = "[When Moving][Once Per Turn] Draw a few cards.";
    const { savedCards } = openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: () =>
        createSuggestion({
          clause: {
            text: sentence,
            match: CustomClauseMatch.SIMILAR.value,
            cardIds: [],
            similar: [{ text: "[When Moving] Gain 1 memory.", cardIds: ["ST1-01"] }],
          },
        }),
    });
    await screen.findByLabelText("Card name");
    type("Effect", sentence);
    openStep(/Effects/);
    const draw = await screen.findByRole("button", { name: "Draw 1 card" });
    expect(screen.queryByText("Not understood")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Use this wording/ })).toBeNull();
    fireEvent.click(draw);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toMatch(
      /\[When Moving\].*Once per turn.*Draw 1 card/i,
    );
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts.effectText).toBe(sentence);
    expect(JSON.parse(savedCards[0]?.script ?? "").effects).toMatchObject([
      { trigger: "WhenMoving", frequency: "OncePerTurn", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] },
    ]);
  });

  it("does not fill in a variable cost or allow a cost outside the supported range", async () => {
    const text = "[Digivolve] Red Lv.4";
    openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: () =>
        createSuggestion({
          clause: {
            text,
            match: CustomClauseMatch.NONE.value,
            cardIds: [],
            digivolutionCostRange: { min: 0, max: 14 },
          },
        }),
    });
    await screen.findByLabelText("Card name");
    type("Effect", text);
    openStep(/Effects/);
    const apply = await screen.findByRole<HTMLButtonElement>("button", { name: "Add a digivolution cost" });
    expect(apply.disabled).toBe(true);
    for (const value of ["1.5", "15", "-1"]) {
      type("Memory cost", value);
      expect(apply.disabled).toBe(true);
    }
    type("Memory cost", "3");
    expect(apply.disabled).toBe(false);
    expect(screen.getByText("[Digivolve] Red Lv.4: Cost 3")).toBeTruthy();
  });

  it("edits only the chosen copy of a repeated sentence and can undo the change", async () => {
    const original = "[On Play] Draw 1.";
    const updated = "[On Play] Draw 2.";
    const seen: string[] = [];
    openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      suggest: ({ effectText = "" }) => {
        seen.push(effectText);
        const clauses = effectText
          .split("\n")
          .flatMap(
            (text) => createSuggestion({ clause: { text, match: CustomClauseMatch.NONE.value, cardIds: [] } }).clauses,
          );
        return { script: null, isComplete: false, clauses };
      },
    });
    await screen.findByLabelText("Card name");
    const both = original + "\n" + original;
    type("Effect", both);
    openStep(/Effects/);
    const edit = await screen.findAllByRole("button", { name: "Edit sentence" });
    fireEvent.click(edit[1]!);
    const dialog = within(screen.getByRole("dialog", { name: "Edit sentence" }));
    const apply = dialog.getByRole<HTMLButtonElement>("button", { name: "Apply changes" });
    const input = dialog.getByRole<HTMLTextAreaElement>("textbox");
    expect(input.value).toBe(original);
    expect(apply.disabled).toBe(true);
    fireEvent.change(input, { target: { value: "   " } });
    expect(apply.disabled).toBe(true);
    fireEvent.change(input, { target: { value: "a".repeat(customCardLimits.cardTextMaxLength) } });
    expect(apply.disabled).toBe(true);
    fireEvent.change(input, { target: { value: updated } });
    fireEvent.click(apply);
    await waitFor(() => expect(seen.at(-1)).toBe(original + "\n" + updated), { timeout: 4000 });
    clickButton("Undo this change");
    selectEffectOption("Edit the text");
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Effect" }).value).toBe(both);
  });

  it("can pause automatic wording while correcting the printed sentence by hand", async () => {
    const { savedCards } = openCardEditor({
      set: createSetWithScript(DRAW_SCRIPT),
      cardNumber: 1,
      suggest: ({ effectText }) => createSuggestion({ script: DRAW_SCRIPT, clause: { text: effectText } }),
    });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Understood");
    selectEffectOption("Pause text updates");
    clickButton("Change: 1");
    clickButton("More: Cards to draw");
    clickButton("Use this value");
    clickButton("Edit sentence");
    const dialog = within(screen.getByRole("dialog", { name: "Edit sentence" }));
    expect(dialog.getByRole<HTMLTextAreaElement>("textbox").value).toBe("[On Play] Draw 1.");
    fireEvent.change(dialog.getByRole("textbox"), { target: { value: "[On Play] Draw 2." } });
    fireEvent.click(dialog.getByRole("button", { name: "Apply changes" }));
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toContain("Draw 2 cards");
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts.effectText).toBe("[On Play] Draw 2.");
    expect(JSON.parse(savedCards[0]?.script ?? "")).toMatchObject({ effects: [{ actions: [{ amount: 2 }] }] });
  });

  it("filters at the caret, navigates suggestions and dismisses them without closing the sentence", async () => {
    openCardEditor({ set: createOwnSet() });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    clickButton("Add sentence");
    const dialog = within(screen.getByRole("dialog", { name: "Add sentence" }));
    const field = dialog.getByRole<HTMLTextAreaElement>("textbox", { name: "Effect" });
    field.focus();
    fireEvent.change(field, { target: { value: "[when m" } });
    const trigger = dialog.getByRole("option", { name: "[When Moving]", selected: true });
    expect(field.getAttribute("aria-activedescendant")).toBe(trigger.id);
    fireEvent.keyDown(field, { key: "Tab" });
    expect(field.value).toBe("[When Moving] ");
    fireEvent.change(field, { target: { value: field.value + "<" } });
    const options = dialog.getAllByRole("option");
    fireEvent.keyDown(field, { key: "ArrowUp" });
    expect(dialog.getByRole("option", { selected: true })).toBe(options.at(-1));
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(dialog.getByRole("option", { selected: true })).toBe(options[0]);
    fireEvent.keyDown(field, { key: "Escape" });
    expect(dialog.queryByRole("listbox")).toBeNull();
    expect(dialog.getByRole("textbox")).toBe(field);
    fireEvent.change(field, { target: { value: field.value + "dr" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(field.value).toBe("[When Moving] ＜Draw 1＞ ");
    expect(field.selectionStart).toBe(field.value.length);
    expect(dialog.queryByRole("listbox")).toBeNull();
  });

  it("replaces a partial keyword in a line, keeping punctuation, later lines and the caret", async () => {
    openCardEditor({ set: createOwnSet() });
    await screen.findByLabelText("Card name");
    const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Effect" });
    field.focus();
    const prefix = "[On Play] <Dr";
    const suffix = ".\n[On Deletion] Gain 1 memory.";
    fireEvent.change(field, {
      target: { value: prefix + ">" + suffix, selectionStart: prefix.length, selectionEnd: prefix.length },
    });
    fireEvent.click(screen.getByRole("option", { name: "＜Draw 1＞" }));
    expect(field.value).toBe("[On Play] ＜Draw 1＞" + suffix);
    expect(field.selectionStart).toBe("[On Play] ＜Draw 1＞".length);
    expect(field.selectionEnd).toBe(field.selectionStart);
    fireEvent.change(field, { target: { value: "[On Play] ga.", selectionStart: 12, selectionEnd: 12 } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(field.value).toBe("[On Play] Gain 1 memory.");
    fireEvent.keyDown(field, { key: " ", ctrlKey: true });
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.blur(field);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("appends sentences to the chosen section without replacing existing card text", async () => {
    const { savedCards } = openCardEditor({ set: createOwnSet(), cardNumber: 1, suggest: suggestDraw });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Understood");
    expect(screen.getAllByRole("button", { name: "Add sentence" })).toHaveLength(1);
    expect(screen.queryByText("Edit the text")).toBeNull();
    expect(screen.queryByText("JSON (advanced)")).toBeNull();
    const mainSection = within(screen.getByRole("region", { name: "Effect" }));
    fireEvent.click(mainSection.getByRole("button", { name: "Add sentence" }));
    const dialog = within(screen.getByRole("dialog", { name: "Add sentence" }));
    const add = dialog.getByRole<HTMLButtonElement>("button", { name: "Add sentence" });
    const text = dialog.getByRole("textbox", { name: "Effect" });
    expect(add.disabled).toBe(true);
    fireEvent.change(text, { target: { value: "a".repeat(customCardLimits.cardTextMaxLength) } });
    expect(add.disabled).toBe(true);
    fireEvent.change(text, { target: { value: "[When Attacking] Draw 2." } });
    fireEvent.click(add);
    expect(screen.queryByRole("dialog")).toBeNull();
    selectEffectOption("Edit the text");
    const main = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Effect" });
    expect(main.value).toBe("[On Play] Draw 1.\n[When Attacking] Draw 2.");
    clickButton("Undo this change");
    expect(main.value).toBe("[On Play] Draw 1.");
    fireEvent.click(mainSection.getByRole("button", { name: "Add sentence" }));
    clickButton("Inherited effect");
    const inherited = within(screen.getByRole("dialog")).getByRole("textbox", { name: "Inherited effect" });
    fireEvent.change(inherited, { target: { value: "[When Attacking] Draw 1." } });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add sentence" }));
    const section = within(screen.getByRole("region", { name: "Inherited effect" }));
    fireEvent.click(section.getByRole("button", { name: "Add sentence" }));
    const append = within(screen.getByRole("dialog"));
    fireEvent.change(append.getByRole("textbox", { name: "Inherited effect" }), {
      target: { value: "[On Deletion] Draw 1." },
    });
    fireEvent.click(append.getByRole("button", { name: "Add sentence" }));
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts).toMatchObject({
      effectText: "[On Play] Draw 1.",
      inheritedEffectText: "[When Attacking] Draw 1.\n[On Deletion] Draw 1.",
    });
  });

  it("keeps an authored script when the new sentence is read and when the addition is undone", async () => {
    const authored = DRAW_SCRIPT.replace('"amount": 1', '"amount": 2');
    openCardEditor({ set: createSetWithScript(authored), cardNumber: 1, suggest: suggestWithSong });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Understood");
    const section = within(screen.getByRole("region", { name: "Effect" }));
    fireEvent.click(section.getByRole("button", { name: "Add sentence" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByRole("textbox"), { target: { value: "Everyone sings." } });
    fireEvent.click(dialog.getByRole("button", { name: "Add sentence" }));
    await screen.findByText("Not understood", {}, { timeout: 4_000 });
    selectEffectOption("Edit the text");
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Effect" }).value).toBe(
      "Everyone sings.\n[On Play] Draw 1.",
    );
    fireEvent.click(section.getByRole("button", { name: /Draw 1/ }));
    expect(section.getByRole("article", { name: "Effect 1" }).textContent).toMatch(/Draw 2 cards/);
    expect(getConfirmButton().disabled).toBe(true);
    selectEffectOption("JSON (advanced)");
    const script = screen.getByLabelText<HTMLTextAreaElement>("Script JSON");
    expect(script.value).toBe(authored);
    clickButton("Undo this change");
    expect(script.value).toBe(authored);
    expect(screen.getByText("Runs automatically")).toBeTruthy();
  });

  it.each([false, true])(
    "replaces the effects of a cleared text with the added sentence (reopened %s)",
    async (isReopened) => {
      const editor = await clearEffectText({ isReopened });
      submitSentence({ label: "Add sentence", text: "[When Attacking] Draw 2." });
      submitSentence({ label: "Add sentence", text: "[On Play] Gain 1 memory." });
      const saved = await saveConfirmed(editor);
      const effectText = "[When Attacking] Draw 2.\n[On Play] Gain 1 memory.";
      expect(saved.facts.effectText).toBe(effectText);
      expect(JSON.parse(saved.script!)).toEqual(JSON.parse(suggestPrintedLines({ effectText }).script));
    },
  );

  it("restores the cleared text and its script when the author undoes the added sentence", async () => {
    await clearEffectText({ isReopened: false });
    submitSentence({ label: "Add sentence", text: "[When Attacking] Draw 2." });
    clickButton("Undo this change");
    expect(screen.getByText("Runs automatically: no effect text")).toBeTruthy();
    submitSentence({ label: "Add sentence", text: "[When Attacking] Draw 2." });
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    clickButton("Undo");
    expect(await screen.findByText("Runs automatically")).toBeTruthy();
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toContain("[On Play]");
  });

  it.each([503, 429])(
    "replaces the effects of a cleared text after a reading fails with %i",
    async (status) => {
      const answers = [() => new Response(JSON.stringify({ error: "failed" }), { status })];
      const suggest = vi.fn<NonNullable<ClearedText["suggest"]>>(
        (request) => answers.pop()?.() ?? suggestPrintedLines(request),
      );
      const editor = await clearEffectText({ isReopened: false, suggest });
      submitSentence({ label: "Add sentence", text: "[When Attacking] Draw 2." });
      await waitFor(() => expect(suggest).toHaveBeenCalledTimes(1));
      if (status === 503) {
        fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
      }
      await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 8000 });
      const saved = await saveConfirmed(editor);
      expect(JSON.parse(saved.script!).effects).toMatchObject([{ trigger: "WhenAttacking" }]);
    },
    15_000,
  );

  it("keeps the review below the effects while a reworded sentence is read", async () => {
    await openPrintedCard({ effectText: "[On Play] Gain 1 memory." });
    expect(isBelowEffects("Runs automatically")).toBe(true);
    editSentenceAt({ index: 0, text: "[On Play] Gain 2 memory." });
    expect(getConfirmButton().disabled).toBe(true);
    expect(isBelowEffects("Does Aegis do what your card says?")).toBe(true);
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    expect(isBelowEffects("Does Aegis do what your card says?")).toBe(true);
  });

  it("shows the new wording as being read instead of the old result", async () => {
    await openPrintedCard({ effectText: "[On Play] Gain 1 memory." });
    editSentenceAt({ index: 0, text: "[On Play] Gain 2 memory." });
    submitSentence({ label: "Add sentence", text: "[When Attacking] Draw 2." });
    const effects = screen.getByRole("region", { name: "Effect" });
    expect(effects.textContent).toContain("Gain 2 memory.");
    expect(within(effects).getByText("Reading your text…")).toBeTruthy();
    expect(effects.textContent).not.toMatch(/Gain 1 memory|Understood/);
    await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 4000 });
    expect(within(effects).queryByText("Reading your text…")).toBeNull();
    expect(within(effects).getAllByText("Understood")).toHaveLength(2);
  });

  it.each([
    { status: 503, error: "Aegis could not read the text" },
    { status: 429, error: "Many requests right now. Aegis tries again in a few seconds." },
  ])(
    "shows that the reading of a reworded sentence failed with $status until it succeeds",
    async ({ status, error }) => {
      const answers = [() => new Response(JSON.stringify({ error: "failed" }), { status })];
      const suggest: ClearedText["suggest"] = (request) =>
        (request.effectText?.includes("2") ? answers.pop()?.() : undefined) ?? suggestPrintedLines(request);
      await openPrintedCard({ effectText: "[On Play] Gain 1 memory.", suggest });
      editSentenceAt({ index: 0, text: "[On Play] Gain 2 memory." });
      expect(document.getElementById(getConfirmButton().getAttribute("aria-describedby")!)?.textContent).toBe(
        "Reading your text…",
      );
      expect(await screen.findByText(error, {}, { timeout: 4000 })).toBeTruthy();
      expect(screen.queryByText("Reading your text…")).toBeNull();
      expect(screen.getAllByText("Aegis must read the text first")).toHaveLength(2);
      expect(screen.getByRole("region", { name: "Effect" }).textContent).toContain("Gain 2 memory.");
      if (status === 503) {
        clickButton("Try again");
      }
      await waitFor(() => expect(getConfirmButton().disabled).toBe(false), { timeout: 8000 });
      expect(screen.queryByText(error)).toBeNull();
    },
    15_000,
  );

  it("removes the effect of a deleted sentence after Manual is chosen and undone before the reading arrives", async () => {
    const editor = await openPrintedCard({ effectText: "[On Play] Draw 1.\n[On Play] Gain 1 memory." });
    selectEffectOption("Edit the text");
    fireEvent.change(screen.getByRole("textbox", { name: "Effect" }), {
      target: { value: "[On Play] Gain 1 memory." },
    });
    selectEffectOption("Keep it Manual");
    clickButton("Undo");
    const saved = await saveConfirmed(editor);
    expect(saved.facts.effectText).toBe("[On Play] Gain 1 memory.");
    expect(JSON.parse(saved.script!).effects).toMatchObject([{ actions: [{ kind: "GainMemory" }] }]);
  });

  it("undoes a text typed in Manual before it restores the script", async () => {
    const effectText = "[On Play] Draw 1.\n[On Play] Gain 1 memory.";
    await openPrintedCard({ effectText });
    selectEffectOption("Edit the text");
    selectEffectOption("Keep it Manual");
    const printed = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Effect" });
    fireEvent.change(printed, { target: { value: "[On Play] Gain 1 memory." } });
    clickButton("Undo");
    expect(printed.value).toBe(effectText);
    clickButton("Undo");
    expect(await screen.findByText("Runs automatically")).toBeTruthy();
  });

  it("creates the first effect directly from the Effects step and can undo the addition", async () => {
    openCardEditor({ set: createOwnSet(), suggest: suggestDraw });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    clickButton("Add sentence");
    type("Effect", "[On Play] Draw 1.");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add sentence" }));
    expect(await screen.findByText("Understood")).toBeTruthy();
    clickButton("Undo this change");
    expect(screen.getByText("Runs automatically: no effect text")).toBeTruthy();
    expect(screen.queryByText(/has a script but no effect text/)).toBeNull();
  });

  it("edits each effect on the same sentence independently without a More menu", async () => {
    openCardEditor({ set: createSetWithScript(DRAW_SCRIPT), cardNumber: 1, suggest: suggestDraw });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Understood");
    expect(screen.queryByRole("button", { name: /^More:/ })).toBeNull();
    clickButton("Add effect to this sentence");
    const first = screen.getByRole("article", { name: "Effect 1" });
    const second = screen.getByRole("article", { name: "Effect 2" });
    expect(second.textContent).toMatch(/\[On Play\]/);
    expect(getConfirmButton().disabled).toBe(true);
    fireEvent.click(within(second).getByRole("button", { name: "Add an action" }));
    clickButton(/^Draw cards/);
    expect(getConfirmButton().disabled).toBe(false);
    fireEvent.click(within(second).getByRole("button", { name: "Add a limit" }));
    expect(second.textContent).toContain("Once per turn");
    expect(first.textContent).not.toContain("Once per turn");
    fireEvent.click(within(second).getByRole("button", { name: "Remove the limit" }));
    expect(second.textContent).not.toContain("Once per turn");
    fireEvent.click(within(first).getByRole("button", { name: "Remove action 1" }));
    expect(first.textContent).toMatch(/This effect does nothing yet/);
    expect(second.textContent).toMatch(/Draw 1 card/);
    expect(screen.queryByText(/The card prints no text for this/)).toBeNull();
    clickButton("Undo");
    fireEvent.click(within(second).getByRole("button", { name: "Remove action 1" }));
    expect(first.textContent).toMatch(/Draw 1 card/);
    expect(second.textContent).toMatch(/This effect does nothing yet/);
    expect(getConfirmButton().disabled).toBe(true);
    fireEvent.click(within(second).getByRole("button", { name: "Remove effect 2" }));
    expect(screen.queryByRole("article", { name: "Effect 2" })).toBeNull();
    expect(first.textContent).toMatch(/Draw 1 card/);
    clickButton("Undo");
    expect(screen.getByRole("article", { name: "Effect 2" }).textContent).toMatch(/This effect does nothing yet/);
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
    fireEvent.click(await screen.findByRole("button", { name: /Understood .*Draw 1/ }));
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
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts.effectText).toBe("[On Play] Draw 1.");
    expect(savedCards[0]?.script).not.toBeNull();
  }, 15_000);

  it("removes the effects of a sentence together with the sentence", async () => {
    openCardEditor({ set: createSetWithScript(DRAW_SCRIPT), cardNumber: 1, suggest: suggestDraw });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    await screen.findByText("Understood");
    clickButton("Remove this sentence");
    expect(await screen.findByText("Runs automatically: no effect text")).toBeTruthy();
    expect(screen.queryByText(/has a script but no effect text/)).toBeNull();
    clickButton("Undo this change");
    expect(await screen.findByText("Runs automatically")).toBeTruthy();
  });

  it("previews only the selected official card and recovers from a missing image on the next pick", async () => {
    openCardEditor({ set: createOwnSet(), cardNumber: 1 });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    selectEffectOption("Copy from an official card");
    const dialog = within(await screen.findByRole("dialog", {}, { timeout: 4_000 }));
    const search = dialog.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "BT21-00" } });
    fireEvent.click(dialog.getByRole("button", { name: /BT21-008/ }));
    const preview = dialog.getByRole("img", { name: /BT21-008/ });
    const replaceText = () => dialog.getByRole<HTMLInputElement>("checkbox", { name: /Also replace my card text/ });
    fireEvent.click(replaceText());
    expect(replaceText().checked).toBe(true);
    for (const url of cardImageUrls("BT21-008")) {
      const image = preview.querySelector("img");
      expect(image?.getAttribute("src")).toBe(url);
      fireEvent.error(image!);
    }
    expect(preview.querySelector("img")).toBeNull();
    expect(preview.querySelector("svg")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: /BT21-009/ }));
    expect(dialog.queryByRole("img", { name: /BT21-008/ })).toBeNull();
    const selected = dialog.getByRole("img", { name: /BT21-009/ });
    expect(replaceText().checked).toBe(false);
    expect(selected.querySelector("img")?.getAttribute("src")).toBe(cardImageUrls("BT21-009")[0]);
    fireEvent.change(search, { target: { value: "BT25-043" } });
    expect(dialog.queryByRole("img", { name: /BT21-009/ })).toBeNull();
  });

  it("keeps the last valid readback while the JSON has a problem and offers the fix", async () => {
    openCardEditor({ set: createSetWithScript(DRAW_SCRIPT), cardNumber: 1 });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    selectEffectOption("JSON (advanced)");
    type("Script JSON", DRAW_SCRIPT.replace('"OnPlay"', '"OnPlya"'));
    expect(screen.getByText("1 problem in the script")).toBeTruthy();
    expect(screen.getByText(/show the last version that worked/)).toBeTruthy();
    expect(screen.getByRole("article", { name: "Effect 1" }).textContent).toMatch(/\[On Play\]/);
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

  it.each([
    { beforeTextEdit: { kind: "Nonsense", effectText: "[On Play] Draw 2." } },
    { beforeTextEdit: { kind: "Digimon", optionName: 4 } },
    { beforeTextEdit: { kind: "Digimon", effectText: ["[On Play] Draw 2."] } },
    { beforeTextEdit: null },
    { beforeTextEdit: "Digimon" },
    { text: 7 },
    { textKey: 1 },
    null,
  ])("ignores the corrupt local draft %j", async (corrupt) => {
    const set = createOwnSet();
    const textKey = getPrintedTextKey(set.cards[0]!.facts);
    const authored = DRAW_SCRIPT.replace('"amount": 1', '"amount": 2');
    const draft = corrupt && { textKey, text: authored, ...corrupt };
    localStorage.setItem(`aegis.custom-card-script.${set.setId}.1`, "draft:" + JSON.stringify(draft));
    openCardEditor({ set, cardNumber: 1, suggest: suggestPrintedLines });
    await screen.findByLabelText("Card name");
    openStep(/Effects/);
    expect((await screen.findByRole("article", { name: "Effect 1" })).textContent).toContain("Draw 1 card");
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

  it("stays with the changes made while the card is being saved", async () => {
    let finishSave = () => undefined as void;
    const { navigate, savedCards } = openCardEditor({
      set: createOwnSet(),
      cardNumber: 1,
      waitForSave: () => new Promise<void>((resolve) => (finishSave = resolve)),
    });
    await screen.findByLabelText("Card name");
    type("Card name", "Fathomon");
    openStep(/Check/);
    clickButton("Save and return");
    await screen.findByText("Saving…");
    openStep(/Details/);
    type("Card name", "Abyssmon");
    await waitFor(() => {
      finishSave();
      expect(savedCards).toHaveLength(1);
    });
    await screen.findByText("Unsaved changes");
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>("Card name").value).toBe("Abyssmon");
    openStep(/Check/);
    clickButton("Save and return");
    await waitFor(() => {
      finishSave();
      expect(navigate).toHaveBeenCalledWith(customCardsRoutes.setWorkspace({ setId: "K7M4Q2XP" }));
    });
    expect(savedCards.map(({ facts }) => facts.name)).toEqual(["Fathomon", "Abyssmon"]);
  });

  it("does not save while a new image is being prepared", async () => {
    openCardEditor({ set: createOwnSet() });
    await screen.findByLabelText("Card name");
    const isSaveDisabled = () => screen.getByRole<HTMLButtonElement>("button", { name: "Save card" }).disabled;
    openStep(/Art/);
    expect(isSaveDisabled()).toBe(false);
    fireEvent.change(screen.getByLabelText("Image file"), {
      target: { files: [new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" })] },
    });
    expect(isSaveDisabled()).toBe(true);
    await waitFor(() => expect(isSaveDisabled()).toBe(false));
  });

  it("leaves at once when nothing changed", async () => {
    const { navigate } = openCardEditor({ set: createOwnSet(), cardNumber: 1 });
    await screen.findByLabelText("Card name");
    clickButton("Next card");
    expect(navigate).toHaveBeenCalledWith(customCardsRoutes.editCard({ setId: "K7M4Q2XP", cardNumber: 2 }));
  });
});
