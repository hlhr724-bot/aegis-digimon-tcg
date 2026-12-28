import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { describe, expect, it } from "vitest";
import { getConfirmationBlocker } from "@/customCards/editor/effects/getConfirmationBlocker";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";
import { createSuggestion } from "@/customCards/editor/testkit/createSuggestion";

const copyLimitText = "[Rule] You can include up to 50 copies of cards with this card's card number in your deck.";
const facts = {
  name: "Tidemon",
  kind: CardKind.Digimon,
  colors: [CardColor.Blue],
  level: 3,
  dp: 2000,
  playCost: 3,
  evoCosts: [],
  attributes: [],
  types: [],
  effectText: copyLimitText,
};

function getBlocker(match: "exact" | "similar") {
  return getConfirmationBlocker({
    facts,
    script: { coverage: "full", residual: [], effects: [] },
    usedSuggestion: {
      suggestion: createSuggestion({
        script: '{"effects": []}',
        clause: { text: copyLimitText, match, effectCount: 0 },
      }),
      status: SuggestionStatus.READY.value,
      retry: () => undefined,
    },
  });
}

describe("what stops an author from confirming a card", () => {
  it("lets a card pass when its only sentence is a deck rule that needs no effect", () => {
    expect(getBlocker("exact")).toBeUndefined();
  });

  it("stops a card with a sentence that was not understood", () => {
    expect(getBlocker("similar")).toMatchObject({ left: 1 });
  });
});
