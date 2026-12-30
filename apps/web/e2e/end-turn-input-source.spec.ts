import type { Page } from "@playwright/test";
import type { ScenarioFixture } from "../../api/src/engine/scenario/types.js";
import { stubCardArtwork } from "./card-artwork";
import { expect, test } from "./scenario-page";

const fixture: ScenarioFixture = {
  name: "end-turn-input-source",
  memory: 3,
  turnSeat: 0,
  turnCount: 2,
  isFirstPlayersFirstTurn: false,
  board: {
    0: { hand: ["BT1-010"], deck: ["BT1-010", "BT1-010"], eggDeck: ["BT1-001"], security: 1, battleArea: ["BT1-010"] },
    1: { deck: ["BT1-010", "BT1-010"], security: 1 },
  },
};

test.use({ hasTouch: true });
test.beforeEach(async ({ page }) => stubCardArtwork(page));

function recordEndPhaseSources(page: Page) {
  const sources: (string | undefined)[] = [];
  page.on("websocket", (socket) => {
    socket.on("framesent", ({ payload }) => {
      const text = payload.toString("latin1");
      if (text.includes("endPhase")) {
        sources.push(/mouse|touch|keyboard|gamepad/.exec(text)?.[0]);
      }
    });
  });
  return sources;
}

test("ending a phase tells the server when the player tapped or used the keyboard", async ({ scenario, page }) => {
  const sources = recordEndPhaseSources(page);
  await scenario.openFixture(fixture, "normal", "none");
  await page.getByRole("button", { name: /^end breeding$/i }).tap();
  await expect.poll(() => sources).toEqual(["touch"]);
  const endTurn = page.getByRole("button", { name: /^end turn$/i });
  await expect(endTurn).toBeEnabled();
  await endTurn.press("Enter");
  await expect.poll(() => sources).toEqual(["touch", "keyboard"]);
});

test("ending a phase tells the server when the player used the mouse or a gamepad", async ({ scenario, page }) => {
  const sources = recordEndPhaseSources(page);
  await page.addInitScript(() => {
    localStorage.setItem("aegis.arena.input", "true");
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: "Test pad", index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons };
    Object.assign(window, { testPadButtons: buttons });
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  const press = async (index: number) => {
    await page.evaluate(async (button) => {
      const { testPadButtons } = window as unknown as { testPadButtons: { pressed: boolean }[] };
      const nextFrames = () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined))));
      await nextFrames();
      testPadButtons[button]!.pressed = true;
      await nextFrames();
      testPadButtons[button]!.pressed = false;
      await nextFrames();
    }, index);
  };
  await scenario.openFixture(fixture, "normal", "none");
  await page.getByRole("button", { name: /^end breeding$/i }).click();
  await expect.poll(() => sources).toEqual(["mouse"]);
  const endTurn = page.getByRole("button", { name: /^end turn$/i });
  await expect(endTurn).toBeEnabled();
  await press(3);
  await expect(endTurn).toBeFocused();
  await press(0);
  await expect.poll(() => sources).toEqual(["mouse", "gamepad"]);
});
