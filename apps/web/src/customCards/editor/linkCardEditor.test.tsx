import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomClauseMatch } from "@aegis/shared/customCards/CustomClauseMatch";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CardKind } from "@aegis/shared/schema/enums";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";
import { openCardEditor } from "@/customCards/editor/testkit/openCardEditor";
import { stubCardEditorBrowser } from "@/customCards/editor/testkit/stubCardEditorBrowser";
import { createOwnSet } from "@/customCards/lab/testkit/createOwnSet";

const LINK = /^Link card/;
const REQUIREMENT = "[Link] [Appmon] trait: Cost 1";
const LINK_TEXT = "[When Linking] ＜Draw 1＞.";
const LINK_FACTS: Partial<CustomCardFacts> = {
  effectText: undefined,
  linkDp: 3000,
  linkRequirementText: REQUIREMENT,
  linkEffectText: LINK_TEXT,
};
const LINK_SCRIPT = JSON.stringify({
  effects: [{ trigger: "WhenLinking", isLinked: true, actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }],
});

const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const getSwitch = (name: RegExp) => screen.getByRole<HTMLButtonElement>("switch", { name });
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

describe("Link cards in the card editor", () => {
  it("swaps the inherited text for the link fields, keeps the security text and saves them", async () => {
    const { savedCards } = openCardEditor({
      set: createSetWithFacts({ effectText: undefined, inheritedEffectText: "[Your Turn] Sing." }),
      cardNumber: 1,
    });
    await screen.findByLabelText("Card name");
    fireEvent.click(getSwitch(LINK));
    expect(screen.queryByLabelText("Inherited effect")).toBeNull();
    type("Security effect", "[Security] Add this card to the hand.");
    expect(screen.getByLabelText<HTMLInputElement>("Link DP").value).toBe("2000");
    type("Link DP", "4000");
    type("Link requirement", REQUIREMENT);
    type("Link effect", LINK_TEXT);
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts).toMatchObject({
      linkDp: 4000,
      linkRequirementText: REQUIREMENT,
      linkEffectText: LINK_TEXT,
      securityEffectText: "[Security] Add this card to the hand.",
    });
    expect(savedCards[0]?.facts).not.toHaveProperty("inheritedEffectText");
  });

  it("removes the link facts when the author turns the switch off", async () => {
    const { savedCards } = openCardEditor({ set: createSetWithFacts(LINK_FACTS), cardNumber: 1 });
    await screen.findByLabelText("Link requirement");
    fireEvent.click(getSwitch(LINK));
    expect(screen.queryByLabelText("Link requirement")).toBeNull();
    expect(screen.getByLabelText("Inherited effect")).toBeTruthy();
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    for (const field of ["linkDp", "linkRequirementText", "linkEffectText"]) {
      expect(savedCards[0]?.facts).not.toHaveProperty(field);
    }
  });

  it("shows the accepted forms next to a requirement that the rules cannot read", async () => {
    const { savedCards } = openCardEditor({ set: createSetWithFacts(LINK_FACTS), cardNumber: 1 });
    const requirement = await screen.findByLabelText("Link requirement");
    type("Link requirement", "Any Digimon");
    clickButton("Save card");
    await waitFor(() => expect(document.activeElement).toBe(requirement));
    expect(requirement.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(requirement.getAttribute("aria-describedby")!)?.textContent).toContain(REQUIREMENT);
    expect(savedCards).toEqual([]);
  });

  it("offers a link to a Digimon or an Option that is not an ACE or a Dual Card", async () => {
    const { savedCards } = openCardEditor({ set: createSetWithFacts(LINK_FACTS), cardNumber: 1 });
    await screen.findByLabelText("Link requirement");
    for (const name of [/^ACE/, /^Dual Card/]) {
      fireEvent.click(getSwitch(name));
      expect(getSwitch(LINK).disabled).toBe(true);
      expect(screen.queryByLabelText("Link requirement")).toBeNull();
      fireEvent.click(getSwitch(name));
      expect(screen.getByLabelText("Link requirement")).toBeTruthy();
    }
    clickButton("Tamer");
    expect(screen.queryByRole("switch", { name: LINK })).toBeNull();
    clickButton("Option");
    expect(getSwitch(LINK).getAttribute("aria-checked")).toBe("true");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts).toMatchObject({ kind: CardKind.Option, linkDp: 3000 });
  });

  it("suggests, reads back and saves the link effect in its own section", async () => {
    const requests: Record<string, string>[] = [];
    const { savedCards } = openCardEditor({
      set: createSetWithFacts(LINK_FACTS),
      cardNumber: 1,
      suggest: (request) => {
        requests.push(request);
        return createSuggestion({
          script: LINK_SCRIPT,
          clause: { section: CustomTextSection.LINK.value, text: LINK_TEXT },
        });
      },
    });
    await screen.findByLabelText("Link requirement");
    openEffects();
    expect(await screen.findByText("Does Aegis do what your card says?")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Link effect" })).toBeTruthy();
    expect(requests).toEqual([{ linkEffectText: LINK_TEXT }]);
    clickButton("Confirm effects");
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(JSON.parse(savedCards[0]?.script ?? "")).toMatchObject({
      effects: [{ trigger: "WhenLinking", isLinked: true }],
    });
  });

  describe("with a [Security] sentence in the main text", () => {
    const text =
      "[Security] Place this card under 1 of your [Sea Beast] trait Digimon as its bottom digivolution card.";
    const clause = { text, match: CustomClauseMatch.NONE.value, cardIds: [] };
    const securityEffect = {
      trigger: "Security",
      isSecurity: true,
      actions: [{ kind: "Draw", controller: "mine", amount: 1 }],
    };
    const openWithScript = async (script: string | null) => {
      const set = createSetWithFacts({ ...LINK_FACTS, linkEffectText: undefined, effectText: text });
      set.cards[0]!.script = script;
      openCardEditor({ set, cardNumber: 1, suggest: () => createSuggestion({ clause }) });
      await screen.findByLabelText("Card name");
      openEffects();
    };
    const expectOneSection = async () => {
      expect((await screen.findByRole("article", { name: "Effect 1" })).textContent).toContain("[Security]");
      expect(screen.queryByRole("region", { name: "Security effect" })).toBeNull();
    };

    it("builds the security effect next to the sentence", async () => {
      await openWithScript(null);
      fireEvent.click(await screen.findByRole("button", { name: "Build this effect" }));
      await expectOneSection();
      expect(screen.getByRole("button", { name: "Add effect to this sentence" })).toBeTruthy();
    });

    it("joins an earlier security effect with a sentence that was printed only", async () => {
      const printedOnlyClauses = [{ section: CustomTextSection.EFFECT.value, text, occurrence: 0 }];
      await openWithScript(JSON.stringify({ effects: [securityEffect], printedOnlyClauses }));
      fireEvent.click(await screen.findByRole("button", { name: "Undo printed only" }));
      await expectOneSection();
      expect(screen.getByRole("button", { name: "Add effect to this sentence" })).toBeTruthy();
    });
  });

  it("builds a face-up security effect in the main text of an Option", async () => {
    const text = "[Security] [All Turns] All of your Digimon sing.";
    const facts = {
      name: "Reef Field",
      kind: CardKind.Option,
      playCost: 2,
      effectText: text,
      securityEffectText: "[Security] ＜Draw 1＞",
    };
    const clauses = [
      { section: CustomTextSection.EFFECT.value, text, match: CustomClauseMatch.NONE.value },
      {
        section: CustomTextSection.SECURITY.value,
        text: facts.securityEffectText,
        match: CustomClauseMatch.NONE.value,
      },
    ].map((clause) => ({ ...clause, effectCount: 0, cardIds: [], similar: [] }));
    openCardEditor({
      set: createSetWithFacts(facts),
      cardNumber: 1,
      suggest: () => ({ script: null, isComplete: false, clauses }),
    });
    await screen.findByLabelText("Card name");
    openEffects();
    const main = within(await screen.findByRole("region", { name: "Effect" }));
    fireEvent.click(await main.findByRole("button", { name: "Build this effect" }));
    expect((await main.findByRole("article", { name: "Effect 1" })).textContent).toContain("[All Turns]");
    expect(main.getByText("Works while this card is face up in security.")).toBeTruthy();
    expect(main.getByText("[Security]").dataset["faceUpSecurity"]).toBe("true");
    const security = within(screen.getByRole("region", { name: "Security effect" }));
    expect(security.getByText("[Security]").dataset["faceUpSecurity"]).toBeUndefined();
    expect(security.getByRole("button", { name: "Build this effect" })).toBeTruthy();
  });

  it("copies the link facts of an official Link card", async () => {
    const { savedCards } = openCardEditor({ set: createOwnSet(), cardNumber: 1 });
    await screen.findByLabelText("Card name");
    openEffects();
    clickButton("Options");
    fireEvent.click(screen.getByRole("menuitem", { name: "Copy from an official card" }));
    const dialog = within(await screen.findByRole("dialog", {}, { timeout: 4_000 }));
    fireEvent.change(dialog.getByLabelText("Search by name, number, or text"), { target: { value: "BT21-009" } });
    fireEvent.click(dialog.getByRole("button", { name: /BT21-009/ }));
    expect(dialog.getByRole("heading", { name: "Link effect" })).toBeTruthy();
    fireEvent.click(dialog.getByRole("checkbox"));
    fireEvent.click(dialog.getByRole("button", { name: /^(Copy this script|Replace my script)$/ }));
    clickButton("Save card");
    await waitFor(() => expect(savedCards).toHaveLength(1));
    expect(savedCards[0]?.facts).toMatchObject({
      linkDp: expect.any(Number),
      linkRequirementText: expect.stringContaining("[Link]"),
      linkEffectText: expect.any(String),
    });
  });
});
