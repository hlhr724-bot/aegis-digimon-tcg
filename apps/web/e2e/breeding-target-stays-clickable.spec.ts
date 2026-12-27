import linkToBreeding from "@api-fixtures/link-to-breeding-through-effect.fixture";
import fixture from "@api-fixtures/breeding-target-stays-clickable.fixture";
import { test, expect } from "@e2e/scenario-page";
import { pickFromHand } from "@e2e/pickFromHand";
import { stubCardArtwork } from "@e2e/card-artwork";

const desktopBoards = [
  { width: 1280, height: 720, colorScheme: "light" },
  { width: 1366, height: 768, colorScheme: "dark" },
  { width: 1536, height: 864, colorScheme: "light" },
  { width: 1920, height: 1080, colorScheme: "dark" },
] as const;

for (const board of desktopBoards) {
  test(`a breeding-area prompt leaves the breeding slot uncovered at ${board.width}x${board.height} ${board.colorScheme}`, async ({
    scenario,
    page,
  }) => {
    await stubCardArtwork(page);
    await page.emulateMedia({ colorScheme: board.colorScheme });
    await page.setViewportSize({ width: board.width, height: board.height });
    await scenario.openFixture(fixture, "normal", "none");
    await scenario.idle();
    await scenario.play("Dokuson Aruba", "Tamer");
    await pickFromHand(page, "Lucemon");
    await expect(page.getByText("This Digimon may move.", { exact: false })).toBeVisible({ timeout: 30_000 });
    const accept = page.getByRole("button", { name: "Yes, activate" });
    const decline = page.getByRole("button", { name: "No, decline" });
    await expect(accept).toBeInViewport({ ratio: 1 });
    await expect(decline).toBeInViewport({ ratio: 1 });
    const slot = page.locator('[data-drop="breeding-you"]');
    await expect(slot).toBeVisible();
    const coveredPoints = await slot.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      let covered = 0;
      for (let column = 1; column <= 5; column++) {
        for (let row = 1; row <= 5; row++) {
          const hit = document.elementFromPoint(
            bounds.left + (bounds.width * column) / 6,
            bounds.top + (bounds.height * row) / 6,
          );
          if (!hit || !element.contains(hit)) covered++;
        }
      }
      return covered;
    });
    expect(coveredPoints).toBe(0);
  });
}

const linkViewports = [
  { width: 1440, height: 1000, dark: false },
  { width: 390, height: 844, dark: true },
] as const;

for (const viewport of linkViewports) {
  test(`a Link effect leaves its breeding target clickable at ${viewport.width}x${viewport.height}`, async ({
    scenario,
    page,
  }) => {
    await stubCardArtwork(page);
    await page.addInitScript((dark) => localStorage.setItem("aegis:darkMode", String(dark)), viewport.dark);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const refs = await scenario.openFixture(linkToBreeding);
    await scenario.idle();
    await scenario.play("Divine Arms Version Ω", "Option");
    await scenario.resolveUntil(
      (state) => state.pendingDecision?.kind === "chooseTargets",
      () => ({ instanceId: refs.instanceId("tidalStream") }),
    );

    const confirm = page.getByRole("button", { name: "Confirm targets", exact: true });
    await expect(confirm).toBeVisible();
    const slot = page.locator('[data-drop="breeding-you"]');
    await slot.click({ trial: true, timeout: 3000 });
    await slot.click();
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect
      .poll(async () => (await scenario.snapshot()).players[0]?.breeding?.linked.map((card) => card.cardId))
      .toEqual(["BT24-091"]);
    await scenario.healthy();
  });
}
