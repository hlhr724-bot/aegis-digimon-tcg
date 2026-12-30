import { answerActivation, expect, test } from "./scenario-page";

for (const viewport of [
  { width: 1366, height: 641 },
  { width: 1280, height: 720 },
]) {
  test(`a hand pick stays above effect notices at ${viewport.width}x${viewport.height}`, async ({ scenario, page }) => {
    await page.setViewportSize(viewport);
    await scenario.openFixture({
      memory: 1,
      turnSeat: 0,
      turnCount: 8,
      isFirstPlayersFirstTurn: false,
      board: {
        0: {
          hand: ["BT26-090", "BT26-074", "BT26-056"],
          deck: Array.from({ length: 5 }, () => "BT26-092"),
          eggDeck: ["P-247"],
          security: ["BT26-092"],
          battleArea: [{ card: "BT26-074" }, { card: "BT24-045" }],
        },
        1: {
          hand: ["BT27-070"],
          deck: Array.from({ length: 5 }, () => "BT27-070"),
          security: ["BT27-070"],
          battleArea: [{ card: "BT27-070", under: ["BT27-063"] }],
        },
      },
    });
    await scenario.play("Kanan Yuki", "Tamer");
    await answerActivation(page, true, "By suspending this Tamer");
    await page.getByRole("button", { name: "Pick Cerberusmon: Werewolf Mode", exact: true }).click();
    await page.getByRole("button", { name: "End Selection", exact: true }).click();

    const rail = page.locator('.board-prompt[data-prompt-surface="left"]');
    const candidate = page.getByRole("button", { name: "Pick Cerberusmon", exact: true });
    await expect(candidate).toBeVisible();
    await expect(page.locator(".match-notice")).toHaveCount(2);
    for (const part of [
      rail.locator(".board-prompt__text"),
      rail.getByRole("button", { name: "End Selection", exact: true }),
    ]) {
      const ownsCenter = await part.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const hit = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
        return element.contains(hit);
      });
      expect(ownsCenter).toBe(true);
    }

    await candidate.click();
    await rail.getByRole("button", { name: "End Selection", exact: true }).click();
    await expect(candidate).toHaveCount(0);
  });
}
