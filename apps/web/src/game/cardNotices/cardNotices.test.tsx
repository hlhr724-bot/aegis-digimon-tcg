// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { cardNoticesPreference } from "@/game/cardNotices/cardNoticesPreference";
import type { NarrationItem } from "@/game/narration";
import { NarrationStack } from "@/game/NarrationStack";
import { ArenaNoticeSettings } from "@/game/screen/layout/ArenaNoticeSettings";
import { Side } from "@/game/side";
import { I18nProvider } from "@/i18n";

const shared = { side: Side.Viewer, batchId: "batch", createdAt: 0 };

function getPanel(id: string): NarrationItem["panel"] {
  return {
    id,
    titleKey: "panel.deckBottomCard",
    side: Side.Viewer,
    cards: [{ cardId: "BT1-010", badge: 1 }],
    ordered: false,
    createdAt: 0,
  };
}

function getEffect(id: string): NarrationItem["notice"] {
  return {
    id,
    side: Side.Viewer,
    fromSecurity: false,
    createdAt: 0,
    body: { variant: "effect", cardId: "BT26-059", timing: "OnPlay", description: "Trash 1, then play a Titan." },
  };
}

const items: NarrationItem[] = [
  { ...shared, id: "effect", notice: getEffect("effect") },
  { ...shared, id: "effect-and-cards", notice: getEffect("effect-and-cards"), panel: getPanel("effect-and-cards") },
  { ...shared, id: "cards", panel: getPanel("cards") },
  {
    ...shared,
    id: "deletion",
    notice: {
      id: "deletion",
      side: Side.Opponent,
      fromSecurity: false,
      createdAt: 0,
      body: { variant: "deletion", cards: [{ cardId: "BT1-010" }] },
    },
  },
];

function renderBoardWithSettings(compact: boolean) {
  localStorage.setItem("aegis.locale", "en");
  return render(
    <I18nProvider>
      <NarrationStack
        narration={new Map(items.map((item) => [item.id, item]))}
        compact={compact}
        nowMs={0}
        rejection={null}
        onAdvance={() => undefined}
        onDismissRejection={() => undefined}
      />
      <ArenaNoticeSettings />
    </I18nProvider>,
  );
}

beforeEach(() => cardNoticesPreference.setEnabled(true));

afterEach(cleanup);

it.each([
  { layout: "desktop", compact: false },
  { layout: "phone", compact: true },
])("hides the card notices and keeps the effect texts on $layout", ({ compact }) => {
  const { container } = renderBoardWithSettings(compact);
  const toggle = screen.getByRole("switch", { name: /^Card notices/ });
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  expect(container.querySelectorAll(".card-move-strip").length).toBeGreaterThan(0);

  fireEvent.click(toggle);

  expect(container.querySelectorAll(".card-move-strip")).toHaveLength(0);
  expect(container.querySelector('[data-slot="narration-cards"]')).toBeNull();
  expect(container.querySelectorAll(".match-notice")).toHaveLength(2);
  expect(localStorage.getItem("aegis.card-notices.enabled")).toBe("false");

  fireEvent.click(toggle);
  expect(container.querySelectorAll(".card-move-strip").length).toBeGreaterThan(0);
});
