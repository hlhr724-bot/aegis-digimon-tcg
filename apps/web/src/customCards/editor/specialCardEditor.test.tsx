// @vitest-environment jsdom
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

const ACE = /^ACE/;
const NO_LEVEL = /^No level/;
const COPY_LIMIT = /^Allow 50 copies in a deck/;
const EVO_COSTS = [{ color: CardColor.Blue, level: 4, memoryCost: 3 }];

const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const getSwitch = (name: RegExp) => screen.getByRole<HTMLButtonElement>("switch", { name });
const isOn = (name: RegExp) => getSwitch(name).getAttribute("aria-checked") === "true";
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

function createSetWithFacts(facts: Partial<CustomCardFacts>): OwnCustomSet {
  const set = createOwnSet();
  return {
    ...set,
    cards: set.cards.map((card) => ({ ...card, facts: { ...card.facts, effectText: undefined, ...facts } })),
  };
}

async function openWithFacts(facts: Partial<CustomCardFacts>) {
  const { savedCards } = openCardEditor({ set: createSetWithFacts(facts), cardNumber: 1 });
  await screen.findByLabelText("Card name");
  return async () => {
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    return savedCards[0]!.facts;
  };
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

describe("special card types in the card editor", () => {
  it("makes an ACE with an Overflow and drops the security text", async () => {
    const save = await openWithFacts({ level: 5, securityEffectText: "[Security] Draw 1." });
    fireEvent.click(getSwitch(ACE));
    expect(getSwitch(ACE).textContent).toContain("Overflow -3");
    expect(screen.queryByLabelText("Security effect")).toBeNull();
    const facts = await save();
    expect(facts).toMatchObject({ level: 5, overflowMemory: 3 });
    expect(facts).not.toHaveProperty("securityEffectText");
  });

  it("moves the default Overflow with the level until the author sets another value", async () => {
    const save = await openWithFacts({ level: 6 });
    const getOverflow = () => screen.getByLabelText<HTMLInputElement>("Overflow").value;
    fireEvent.click(getSwitch(ACE));
    expect(getOverflow()).toBe("4");
    type("Level", "7");
    expect(getOverflow()).toBe("5");
    type("Overflow", "2");
    type("Level", "5");
    expect(getOverflow()).toBe("2");
    expect(await save()).toMatchObject({ level: 5, overflowMemory: 2 });
  });

  it("lets a Digimon of any level or without a level be an ACE, but not a Dual Card", async () => {
    const save = await openWithFacts({ level: 5, overflowMemory: 3 });
    expect(isOn(ACE)).toBe(true);
    fireEvent.click(screen.getByRole("switch", { name: /^Dual Card/ }));
    expect([isOn(ACE), getSwitch(ACE).disabled]).toEqual([false, true]);
    fireEvent.click(screen.getByRole("switch", { name: /^Dual Card/ }));
    expect(isOn(ACE)).toBe(true);
    type("Level", "3");
    expect(isOn(ACE)).toBe(true);
    fireEvent.click(getSwitch(NO_LEVEL));
    const facts = await save();
    expect(facts.overflowMemory).toBe(3);
    expect(facts).not.toHaveProperty("level");
  });

  it("removes the level and the digivolution costs, and gives a level back", async () => {
    const save = await openWithFacts({ evoCosts: EVO_COSTS });
    fireEvent.click(getSwitch(NO_LEVEL));
    expect(screen.queryByRole("textbox", { name: "Level" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Digivolution costs" })).toBeNull();
    const facts = await save();
    expect(facts).not.toHaveProperty("level");
    expect(facts.evoCosts).toEqual([]);
    fireEvent.click(getSwitch(NO_LEVEL));
    expect(screen.getAllByRole<HTMLInputElement>("textbox", { name: "Level" })[0]?.value).toBe("3");
  });

  it("opens a saved card without a level and keeps it that way", async () => {
    const save = await openWithFacts({ kind: CardKind.DigiEgg, level: undefined, playCost: undefined, dp: undefined });
    expect(isOn(NO_LEVEL)).toBe(true);
    expect(await save()).not.toHaveProperty("level");
  });

  it("gives a level to a Tamer that becomes a Digimon", async () => {
    const save = await openWithFacts({ kind: CardKind.Tamer, level: undefined, dp: undefined });
    expect(screen.queryByRole("switch", { name: NO_LEVEL })).toBeNull();
    clickButton("Digimon");
    expect(isOn(NO_LEVEL)).toBe(false);
    expect((await save()).level).toBe(3);
  });

  it("saves a second form and asks for the first one", async () => {
    const save = await openWithFacts({});
    type("Second form", "Appmon");
    clickButton("Save card");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Form")));
    type("Form", "God");
    expect(await save()).toMatchObject({ form: "God", secondForm: "Appmon" });
  });

  it("raises the copy limit and lowers it again", async () => {
    const save = await openWithFacts({});
    fireEvent.click(getSwitch(COPY_LIMIT));
    expect(getSwitch(COPY_LIMIT).textContent).toContain("[Rule] You can include up to 50 copies");
    fireEvent.click(getSwitch(COPY_LIMIT));
    fireEvent.click(getSwitch(COPY_LIMIT));
    expect((await save()).maxCountInDeck).toBe(50);
  });

  it("reflects the copy limit already printed in the effect", async () => {
    await openWithFacts({ effectText: "You can include up to 50 cards with this card's card number in your deck." });
    expect(isOn(COPY_LIMIT)).toBe(true);
    expect(getSwitch(COPY_LIMIT).disabled).toBe(true);
  });

  it("stops at three card colors and two option colors", async () => {
    await openWithFacts({ colors: [CardColor.Blue] });
    const getColors = (name: string) => within(screen.getByRole("group", { name }));
    const click = (group: string, name: string) => fireEvent.click(getColors(group).getByRole("button", { name }));
    click("Colors", "Red");
    click("Colors", "Green");
    expect(getColors("Colors").getByRole<HTMLButtonElement>("button", { name: "Yellow" }).disabled).toBe(true);
    fireEvent.click(screen.getByRole("switch", { name: /^Dual Card/ }));
    click("Option color requirement", "Red");
    expect(
      getColors("Option color requirement").getByRole<HTMLButtonElement>("button", { name: "Green" }).disabled,
    ).toBe(true);
  });
});
