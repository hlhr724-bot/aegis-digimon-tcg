import fixture from "@api-fixtures/homeros-main-actions.fixture";
import { test, expect, type Page } from "@playwright/test";
import { ScenarioPage } from "@e2e/scenario-page";
import { startBrowserServer } from "@e2e/server";
import { stubCardArtwork } from "@e2e/card-artwork";

test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

type Params = {
  page: Page;
  scenario: ScenarioPage;
};

async function openMainPhase({ page, scenario }: Params) {
  await stubCardArtwork(page);
  const refs = await scenario.openFixture({ ...fixture, presentation: { timed: true } }, "normal", "none");
  await scenario.resolveUntil((s) => s.phase === "Breeding" && !s.pendingDecision);
  await page.locator('[data-drop="breeding-you"]').tap();
  await scenario.resolveUntil((s) => s.phase === "Main" && s.memory === 4 && !s.pendingDecision);
  await expect(page.getByRole("button", { name: /^End turn$/i })).toBeEnabled();
  return page.locator(`[data-drop="perm-you"][data-id="${refs.permanentId("patamon")}"]`);
}

test("Patamon can attack and digivolve after reconnecting during the Main phase with Homeros", async ({
  page,
}, info) => {
  const server = await startBrowserServer({ holdBotAfterTurn: 2 });
  const scenario = new ScenarioPage(page, server.useFixture);
  try {
    const target = await openMainPhase({ page, scenario });
    await target.tap();
    await expect(page.getByRole("button", { name: "Attack", exact: true })).toBeEnabled();
    const roomId = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("aegis:matchSession")!).roomId);
    const before = await roomId();
    expect(before).toBeTruthy();
    await page.keyboard.press("Escape");
    const start = scenario.errors.length;
    await server.edge.stop();
    await expect(page.getByText("Reconnecting…")).toBeVisible();
    await server.edge.start();
    await expect(page.getByText("Reconnecting…")).toHaveCount(0);
    await expect(page.getByText("Connection restored")).toBeVisible();
    const errors = scenario.errors.splice(start);
    expect(errors.every((message) => message === "Failed to load resource: net::ERR_CONNECTION_REFUSED")).toBe(true);
    await expect(page.getByRole("button", { name: /^End turn$/i })).toBeEnabled();
    expect(await roomId()).toBe(before);
    await target.tap();
    await expect(page.getByRole("button", { name: "Attack", exact: true })).toBeEnabled();
    await page.keyboard.press("Escape");
    const angemon = page.getByTestId("hand").getByRole("img", { name: "Angemon", exact: true });
    await angemon.tap();
    await expect(page.getByRole("button", { name: "Shrink hand", exact: true })).toBeVisible();
    await angemon.tap();
    await expect(page.getByRole("button", { name: "Play Digimon", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "Digivolve", exact: true }).tap();
    await target.tap();
    await scenario.resolveUntil(
      (s) => s.players[0]!.battleArea.some((p) => p.topCard.cardId === "BT25-034") && !s.pendingDecision,
    );
    await scenario.healthy();
  } finally {
    await scenario.evidence(info);
    await page.close();
    await server.close();
  }
});

test("a phone can target security while the Main phase notice is still active", async ({ page }, info) => {
  const server = await startBrowserServer({ holdBotAfterTurn: 2 });
  const scenario = new ScenarioPage(page, server.useFixture);
  try {
    const target = await openMainPhase({ page, scenario });
    const notice = page.locator('[data-slot="narration"]');
    await expect(notice).toBeVisible();
    await target.tap();
    await page.getByRole("button", { name: "Attack", exact: true }).tap();
    await expect(notice).toBeHidden({ timeout: 1500 });
    await expect(notice).toHaveCount(1);
    await page.locator('[data-drop="opp-security"]').tap({ timeout: 1500 });
    await expect
      .poll(async () => (await scenario.presentation()).events.map((event) => event.kind))
      .toContain("attackDeclared");
    await scenario.healthy();
  } finally {
    await scenario.evidence(info);
    await page.close();
    await server.close();
  }
});

test("a lost play warns before disconnect and can be retried once after resuming", async ({ page }, info) => {
  const server = await startBrowserServer({ holdBotAfterTurn: 2 });
  const scenario = new ScenarioPage(page, server.useFixture);
  try {
    await page.addInitScript(() => localStorage.setItem("aegis:darkMode", "true"));
    await openMainPhase({ page, scenario });
    const angemon = page.getByTestId("hand").getByRole("img", { name: "Angemon", exact: true });
    const play = page.getByRole("button", { name: "Play Digimon", exact: true });
    const warning = page.locator(".game-connection-notice");
    await angemon.tap();
    await expect(play).toBeEnabled();
    server.edge.dropOutgoingMessages();
    await play.tap();
    await expect(warning).toHaveText("Waiting for the server to confirm your move.", { timeout: 4500 });
    await expect(angemon).toBeVisible();
    let attempts = 0;
    await page.route("**/matchmake/reconnect/**", async (route) => {
      if (route.request().method() === "POST" && ++attempts < 4) {
        await route.abort("connectionfailed");
        return;
      }
      await route.continue();
    });
    const start = scenario.errors.length;
    await server.edge.stop();
    await expect(page.getByText("Reconnecting…")).toBeVisible();
    await server.edge.start();
    await expect(page.getByRole("heading", { name: "Connection lost" })).toBeVisible();
    await expect(page.getByText("Attempt 3", { exact: true })).toBeVisible();
    await expect(warning).toContainText("Connection restored");
    await expect(warning).toContainText("Check the board before trying again.");
    await expect(angemon).toBeVisible();
    expect((await scenario.snapshot()).memory).toBe(4);
    const errors = scenario.errors.splice(start);
    expect(attempts).toBe(4);
    expect(errors).toEqual(Array(3).fill("Failed to load resource: net::ERR_CONNECTION_FAILED"));
    const count = (await scenario.presentation()).events.length;
    await angemon.tap();
    await play.tap();
    await expect
      .poll(
        async () =>
          (await scenario.presentation()).events.slice(count).filter((event) => event.kind === "cardPlayed").length,
      )
      .toBe(1);
    await expect(warning).toHaveCount(0, { timeout: 2_000 });
    await scenario.healthy();
  } finally {
    await scenario.evidence(info);
    await page.close();
    await server.close();
  }
});
