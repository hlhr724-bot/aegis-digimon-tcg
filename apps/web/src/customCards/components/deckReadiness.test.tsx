// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { customBuildStore } from "@/customCards/builds/customBuildStore";
import { DeckReadiness } from "@/customCards/components/DeckReadiness";
import { createCustomBuildPayload } from "@/customCards/testkit/createCustomBuildPayload";
import { stubCustomCardsFetch } from "@/customCards/testkit/stubCustomCardsFetch";
import { I18nProvider } from "@/i18n/I18nProvider";

const MANUAL_NUMBER = 13;
const customBuild = { setId: "K7M4Q2XP", build: 41 };
const payload = createCustomBuildPayload({
  ...customBuild,
  cards: Array.from({ length: MANUAL_NUMBER }, (_, index) => ({
    cardNumber: index + 1,
    isScripted: index + 1 !== MANUAL_NUMBER,
  })),
});
const cardIds = payload.cards.map(({ definition }) => definition.cardId);
const scriptedCards = cardIds.slice(0, 12).flatMap((cardId) => Array<string>(4).fill(cardId));
const official = ["BT1-010", "BT1-010"];

beforeAll(async () => {
  stubCustomCardsFetch({ "/builds/41": payload });
  await customBuildStore.load(customBuild);
  vi.unstubAllGlobals();
});

afterEach(() => cleanup());

function renderReadiness(deck: Partial<ResolvedCustomDeck>) {
  const { container } = render(
    <I18nProvider>
      <DeckReadiness
        deck={{ mainDeck: [...scriptedCards, ...official], eggDeck: [], missingCardNumbers: [], ...deck }}
        customBuild={customBuild}
      />
    </I18nProvider>,
  );
  return container.querySelector(".cc-readiness")!;
}

it("reports a scripted deck as ready with one bit per card", () => {
  const strip = renderReadiness({});
  expect(strip.getAttribute("data-ready")).toBe("true");
  expect(strip.querySelectorAll('[data-state="scripted"]')).toHaveLength(48);
  expect(strip.querySelectorAll('[data-state="official"]')).toHaveLength(2);
  expect(screen.getByText("Ready for Custom queue, the bot, and private rooms.")).toBeTruthy();
});

it("sends a deck with a Manual card to the manual table", () => {
  const strip = renderReadiness({ mainDeck: [...scriptedCards, "BT1-010", cardIds[MANUAL_NUMBER - 1]!] });
  expect(strip.getAttribute("data-ready")).toBeNull();
  expect(screen.getByText("1 Manual card. Play this deck in a private room on the manual table.")).toBeTruthy();
});

it("explains an unfinished deck and cards that left the set", () => {
  renderReadiness({ mainDeck: scriptedCards });
  expect(screen.getByText("48/50 main deck cards. Finish this deck to play it.")).toBeTruthy();
  cleanup();
  renderReadiness({ missingCardNumbers: [14, 15] });
  expect(screen.getByText("2 cards are not in this version of the set. Replace them to play.")).toBeTruthy();
});
