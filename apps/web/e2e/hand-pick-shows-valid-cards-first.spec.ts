import { expect, test } from "./scenario-page";

for (const viewport of [
  { width: 1366, height: 641 },
  { width: 390, height: 844 },
]) {
  test(`a full hand opens a pick on its only valid card at ${viewport.width}px`, async ({ scenario, page }) => {
    await page.setViewportSize(viewport);
    await scenario.openFixture({
      memory: 2,
      turnSeat: 0,
      turnCount: 6,
      isFirstPlayersFirstTurn: false,
      board: {
        0: {
          hand: ["LM-028", ...Array.from({ length: 9 }, () => "ST26-05"), "EX11-016"],
          deck: Array.from({ length: 5 }, () => "ST26-05"),
          eggDeck: ["ST26-01"],
          security: ["ST26-05"],
          battleArea: [{ card: "P-215", under: ["BT27-022"] }],
        },
        1: {
          deck: Array.from({ length: 5 }, () => "ST26-05"),
          security: ["ST26-05"],
        },
      },
    });
    await scenario.play("Blue Scramble", "Option");

    const candidate = page.getByRole("button", { name: "Pick PolarBearmon", exact: true });
    await expect(candidate).toBeInViewport({ ratio: 0.9 });
    await expect(page.getByTestId("hand").locator("[data-hand-instance-id]").first()).toHaveAttribute(
      "data-hand-card-id",
      "EX11-016",
    );
    await candidate.click();
    await page.getByRole("button", { name: "End Selection", exact: true }).click();
    await page.getByRole("button", { name: /alternate requirement/i }).click();
    await expect
      .poll(async () =>
        (await scenario.snapshot()).players[0]!.battleArea.map((permanent) => permanent.topCard?.cardId),
      )
      .toContain("EX11-016");
  });
}
