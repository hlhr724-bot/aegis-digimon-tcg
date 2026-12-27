import fixture from "../../api/src/engine/scenarios/security-reveal-beside-pinned-match-log.fixture";
import { test, expect } from "./scenario-page";

test("revealed security cards stay clickable while the match log is pinned", async ({ scenario, page }) => {
  await page.addInitScript(() => localStorage.setItem("aegis.match-log-display", "both"));
  await page.setViewportSize({ width: 1440, height: 900 });
  const refs = await scenario.openFixture(fixture, "normal", "none");
  await scenario.resolveUntil((state) => state.phase === "Main" && !state.pendingDecision);
  const matchLog = page.locator(".fixed-match-log");
  await expect(matchLog).toBeVisible();

  await scenario.attack(refs.permanentId("attacker"));
  const revealedCard = page.getByTestId("side-panel").locator(".card-move-strip__art").first();
  await Promise.all([
    revealedCard.hover({ timeout: 30_000 }),
    scenario.resolveUntil(
      (state) => !state.pendingDecision && state.players[1]!.securityCount === 4,
      () => ({}),
    ),
  ]);
  await expect(matchLog).toBeHidden();

  await revealedCard.click();
  await expect(page.locator(".card-zoom")).toBeVisible();
});
