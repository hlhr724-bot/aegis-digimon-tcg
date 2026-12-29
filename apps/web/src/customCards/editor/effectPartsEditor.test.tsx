// @vitest-environment jsdom
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

const SENTENCE = "[On Play] Draw 1.";
const OFFICIAL_TEXT = "[On Play] Delete 1 of your opponent's Digimon.";
const OFFICIAL_SCRIPT = JSON.stringify({
  effects: [
    {
      trigger: "OnPlay",
      description: OFFICIAL_TEXT,
      actions: [{ kind: "Delete", target: { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 } }],
    },
  ],
});

const clickButton = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const getEffect = () => screen.getByRole("article", { name: "Effect 1" });

async function startFromOfficialEffect() {
  const editor = openCardEditor({
    set: createOwnSet(),
    cardNumber: 1,
    suggest: () =>
      createSuggestion({
        clause: {
          text: SENTENCE,
          match: CustomClauseMatch.SIMILAR.value,
          cardIds: [],
          similar: [
            { text: OFFICIAL_TEXT, cardIds: ["ST1-01"], script: OFFICIAL_SCRIPT },
            { text: "[On Play] Sing.", cardIds: ["ST1-02"] },
          ],
        },
      }),
  });
  await screen.findByLabelText("Card name");
  const steps = within(screen.getByRole("navigation", { name: "Card steps" }));
  fireEvent.click(steps.getByRole("button", { name: /Effects/ }));
  fireEvent.click(await screen.findByRole("button", { name: /^Official wordings/ }));
  fireEvent.click(await screen.findByRole("button", { name: `Start from this effect: ${OFFICIAL_TEXT}` }));
  return editor;
}

function openPlace(name: RegExp) {
  clickButton("Add or remove parts");
  const dialog = screen.getByRole("dialog", { name: "What do you want to change?" });
  fireEvent.click(within(dialog).getByRole("button", { name }));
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

describe("building an effect from parts", () => {
  it("keeps the printed sentence and loads the effect of a similar official card", async () => {
    const { savedCards } = await startFromOfficialEffect();
    expect(getEffect().textContent).toMatch(/Delete 1 of your opponent's Digimon/);
    expect(document.activeElement?.textContent).toContain(SENTENCE);
    expect(screen.queryByRole("button", { name: /^Start from this effect/ })).toBeNull();
    clickButton("Yes, both say the same");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts.effectText).toBe(SENTENCE);
    expect(JSON.parse(savedCards[0]?.script ?? "")).toMatchObject({
      effects: [{ description: SENTENCE, actions: [{ kind: "Delete" }] }],
    });
  });

  it("offers to start only from a wording that has a script", async () => {
    await startFromOfficialEffect();
    clickButton("Undo");
    expect(await screen.findAllByRole("button", { name: /^Use this wording/ })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /^Start from this effect/ })).toHaveLength(1);
  });

  it("adds and removes a condition, a cost and a filter through the menus", async () => {
    await startFromOfficialEffect();
    const parts = [
      {
        place: /^The whole effect/,
        choice: /^If you have a card/,
        removal: /^Remove: You have a Tamer/,
        text: /you have a Tamer/i,
      },
      {
        place: /^An action/,
        choice: /^Cost: trash cards/,
        removal: /^Remove: Trash 1 card/,
        text: /trash 1 card in your hand/i,
      },
      {
        place: /^Which cards.*opponent's Digimon/,
        choice: /^Level at most/,
        removal: /^Remove: .*level/,
        text: /with a level of at most 4/,
      },
    ];
    for (const { place, choice, text } of parts) {
      openPlace(place);
      clickButton(choice);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(getEffect().textContent).toMatch(text);
    }
    for (const { place, removal, text } of parts) {
      openPlace(place);
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: removal }));
      expect(getEffect().textContent).not.toMatch(text);
    }
    expect(getEffect().textContent).toMatch(/Delete 1 of your opponent's Digimon/);
  });

  it("removes a condition next to its effect without reopening the parts dialog", async () => {
    await startFromOfficialEffect();
    openPlace(/^The whole effect/);
    clickButton(/^If you have a card/);
    const effect = within(getEffect());
    fireEvent.click(effect.getByRole("button", { name: /^Remove: You have a Tamer/ }));
    expect(getEffect().textContent).not.toMatch(/you have a Tamer/i);
    expect(getEffect().textContent).toMatch(/Delete 1 of your opponent's Digimon/);
    expect(screen.queryByRole("dialog")).toBeNull();
    clickButton("Undo");
    expect(getEffect().textContent).toMatch(/you have a Tamer/i);
  });

  it("moves the focus with the author between the places of an effect", async () => {
    await startFromOfficialEffect();
    openPlace(/^Which cards/);
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "Which cards" }));
    clickButton("Choose another place");
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "What do you want to change?" }));
  });
});
