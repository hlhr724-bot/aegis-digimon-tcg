import type { ScenarioFixture } from "../../api/src/engine/scenario/types.js";
import { stubCardArtwork } from "./card-artwork";
import { expect, test } from "./scenario-page";

const fixture: ScenarioFixture = {
  name: "attack-target-end-turn",
  memory: 3,
  turnSeat: 0,
  turnCount: 2,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      deck: ["BT1-010", "BT1-010"],
      security: 1,
      battleArea: [{ as: "attacker", card: "BT1-010" }],
    },
    1: { deck: ["BT1-010", "BT1-010"], security: 2 },
  },
};

test.use({ viewport: { width: 1920, height: 945 } });
test.beforeEach(async ({ page }) => stubCardArtwork(page));

test("a second click after choosing Attack does not end the turn", async ({ scenario, page }) => {
  const sent: string[] = [];
  let clickReports = "";
  page.on("websocket", (socket) => {
    socket.on("framesent", ({ payload }) => {
      const text = payload.toString("latin1");
      if (text.includes("viewport")) {
        clickReports += text;
        return;
      }
      const type = /endPhase|attack/.exec(text)?.[0];
      if (type) sent.push(type);
    });
  });
  const references = await scenario.openFixture(fixture, "normal", "none");
  const endTurn = page.getByRole("button", { name: /^end turn$/i });
  await expect(endTurn).toBeEnabled();
  sent.length = 0;
  await page.locator(`[data-drop="perm-you"][data-id="${references.permanentId("attacker")}"]`).click();
  await page.getByRole("button", { name: "Attack", exact: true }).click();
  const box = (await endTurn.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(endTurn).toBeDisabled();
  await page.getByRole("button", { name: /^Opponent security/ }).click();
  await expect.poll(() => sent[0]).toBe("attack");
  expect(sent).not.toContain("endPhase");
  await expect
    .poll(() => clickReports)
    .toMatch(/overlay\.attack[^]*game-end-turn-orb game\.endTurn disabled[^]*opp-security/);
});

test("cancelling the attack lets the player end the turn again", async ({ scenario, page }) => {
  const references = await scenario.openFixture(fixture, "normal", "none");
  const endTurn = page.getByRole("button", { name: /^end turn$/i });
  await expect(endTurn).toBeEnabled();
  await page.locator(`[data-drop="perm-you"][data-id="${references.permanentId("attacker")}"]`).click();
  await page.getByRole("button", { name: "Attack", exact: true }).click();
  await expect(endTurn).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(endTurn).toBeEnabled();
});
