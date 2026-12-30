import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CardColor } from "@aegis/shared/schema/enums";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

const DUAL_SWITCH = /^Dual Card: add an Option side/;
const OPTION_TEXT = "[Main] Draw 1.";
const DUAL_FACTS: Partial<CustomCardFacts> = {
  colors: [CardColor.Blue, CardColor.Red],
  effectText: undefined,
  optionName: "Abyssal Maelstrom",
  optionEffectText: OPTION_TEXT,
  optionColors: [CardColor.Red],
};
const MAIN_SCRIPT = JSON.stringify({
  effects: [{ trigger: "Main", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }],
});

const clickButton = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const getSwitch = () => screen.getByRole("switch", { name: DUAL_SWITCH });
const getOptionColors = () => screen.getByRole("group", { name: "Option color requirement" });
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const openEffects = () =>
  fireEvent.click(
    within(screen.getByRole("navigation", { name: "Card steps" })).getByRole("button", { name: /Effects/ }),
  );

function createSetWithFacts(facts: Partial<CustomCardFacts>): OwnCustomSet {
  const set = createOwnSet();
  return { ...set, cards: set.cards.map((card) => ({ ...card, facts: { ...card.facts, ...facts } })) };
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

describe("Option side of a card", () => {
  it("swaps the inherited and security texts for the Option fields and saves them", async () => {
    const { savedCards } = openCardEditor({
      set: createSetWithFacts({ effectText: undefined, inheritedEffectText: "[Your Turn] Sing." }),
      cardNumber: 1,
    });
    await screen.findByLabelText("Card name");
    expect(getSwitch().getAttribute("aria-checked")).toBe("false");
    fireEvent.click(getSwitch());
    expect(getSwitch().getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByLabelText("Inherited effect")).toBeNull();
    expect(screen.queryByLabelText("Security effect")).toBeNull();
    expect(screen.getByLabelText("Use cost")).toBeTruthy();
    type("Option name", "Abyssal Maelstrom");
    type("Option effect", OPTION_TEXT);
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts).toMatchObject({
      optionName: "Abyssal Maelstrom",
      optionEffectText: OPTION_TEXT,
      optionColors: [CardColor.Blue],
    });
    expect(savedCards[0]?.facts.inheritedEffectText).toBeUndefined();
  });

  it("removes the three Option fields when the author turns the Option side off", async () => {
    const { savedCards } = openCardEditor({ set: createSetWithFacts(DUAL_FACTS), cardNumber: 1 });
    await screen.findByLabelText("Option name");
    fireEvent.click(getSwitch());
    expect(screen.queryByLabelText("Option name")).toBeNull();
    expect(screen.queryByLabelText("Option effect")).toBeNull();
    expect(screen.getByLabelText("Inherited effect")).toBeTruthy();
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    const { optionName, optionEffectText, optionColors } = savedCards[0]!.facts;
    expect([optionName, optionEffectText, optionColors]).toEqual([undefined, undefined, undefined]);
  });

  it("offers only the card colors and drops an option color that the card loses", async () => {
    openCardEditor({ set: createSetWithFacts(DUAL_FACTS), cardNumber: 1 });
    await screen.findByLabelText("Option name");
    const listColors = () =>
      within(getOptionColors())
        .getAllByRole("button")
        .map((chip) => `${chip.textContent}${chip.getAttribute("aria-pressed") === "true" ? " selected" : ""}`);
    expect(listColors()).toEqual(["Blue", "Red selected"]);
    fireEvent.click(within(screen.getByRole("group", { name: "Colors" })).getByRole("button", { name: "Red" }));
    expect(listColors()).toEqual(["Blue selected"]);
  });

  it("asks for the Option name and effect before it saves", async () => {
    const { savedCards } = openCardEditor({ set: createSetWithFacts({ effectText: undefined }), cardNumber: 1 });
    await screen.findByLabelText("Card name");
    fireEvent.click(getSwitch());
    clickButton("Save card");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Option name")));
    expect(screen.getByLabelText("Option name").closest("details")?.open).toBe(true);
    expect(screen.getByLabelText("Option effect").getAttribute("aria-invalid")).toBe("true");
    type("Option name", "Abyssal Maelstrom");
    clickButton("Save card");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Option effect" })));
    type("Option effect", OPTION_TEXT);
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Option effect" }));
    expect(savedCards).toEqual([]);
  });

  it("offers an Option side only to a Digimon", async () => {
    const { savedCards } = openCardEditor({ set: createSetWithFacts(DUAL_FACTS), cardNumber: 1 });
    await screen.findByLabelText("Option name");
    clickButton("Tamer");
    expect(screen.queryByRole("switch", { name: DUAL_SWITCH })).toBeNull();
    expect(screen.getByLabelText("Security effect")).toBeTruthy();
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts).not.toHaveProperty("optionName");
  });

  it("suggests, reads back and saves the Main effect of the Option text", async () => {
    const requests: Record<string, string>[] = [];
    const { savedCards } = openCardEditor({
      set: createSetWithFacts(DUAL_FACTS),
      cardNumber: 1,
      suggest: (request) => {
        requests.push(request);
        return createSuggestion({
          script: MAIN_SCRIPT,
          clause: { section: CustomTextSection.OPTION.value, text: OPTION_TEXT },
        });
      },
    });
    await screen.findByLabelText("Option name");
    openEffects();
    expect(await screen.findByText("Does Aegis do what your card says?")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Option effect" })).toBeTruthy();
    expect(requests).toEqual([expect.objectContaining({ optionEffectText: OPTION_TEXT })]);
    clickButton("Confirm effects");
    expect(screen.getByText("Runs automatically")).toBeTruthy();
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]?.script ?? "")).toMatchObject({ effects: [{ trigger: "Main" }] });
  });

  it("copies the Option side of an official Dual Card and keeps the card colors", async () => {
    const { savedCards } = openCardEditor({ set: createOwnSet(), cardNumber: 1 });
    await screen.findByLabelText("Card name");
    openEffects();
    clickButton("Options");
    fireEvent.click(screen.getByRole("menuitem", { name: "Copy from an official card" }));
    const dialog = within(await screen.findByRole("dialog", {}, { timeout: 4_000 }));
    fireEvent.change(dialog.getByLabelText("Search by name, number, or text"), { target: { value: "BT25-043" } });
    fireEvent.click(dialog.getByRole("button", { name: /Habakirimon/ }));
    expect(dialog.getByRole("heading", { name: "Option effect" })).toBeTruthy();
    fireEvent.click(dialog.getByRole("checkbox"));
    fireEvent.click(dialog.getByRole("button", { name: /^(Copy this script|Replace my script)$/ }));
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts).toMatchObject({
      optionName: "Habakiri",
      optionEffectText: expect.stringContaining("[Main]"),
      optionColors: [CardColor.Blue],
    });
  });

  it("restores the author's texts when a copy that replaced them is undone", async () => {
    const { savedCards } = openCardEditor({
      set: createSetWithFacts({ effectText: "[On Play] Draw 1.", inheritedEffectText: "[Your Turn] Sing." }),
      cardNumber: 1,
    });
    await screen.findByLabelText("Card name");
    openEffects();
    const copyCard = async () => {
      clickButton("Options");
      fireEvent.click(screen.getByRole("menuitem", { name: "Copy from an official card" }));
      const dialog = within(await screen.findByRole("dialog", {}, { timeout: 4_000 }));
      fireEvent.change(dialog.getByLabelText("Search by name, number, or text"), { target: { value: "BT25-043" } });
      fireEvent.click(dialog.getByRole("button", { name: /Habakirimon/ }));
      fireEvent.click(dialog.getByRole("checkbox"));
      fireEvent.click(dialog.getByRole("button", { name: /^(Copy this script|Replace my script)$/ }));
    };
    await copyCard();
    clickButton("Undo");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts).toMatchObject({
      effectText: "[On Play] Draw 1.",
      inheritedEffectText: "[Your Turn] Sing.",
    });
    expect(savedCards[0]?.facts.optionName).toBeUndefined();
  });
});
