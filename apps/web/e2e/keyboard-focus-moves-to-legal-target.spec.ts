import type { ScenarioFixture } from "#api/engine/scenario/types";
import { stubCardArtwork } from "./card-artwork";
import { expect, test, type ScenarioPage } from "./scenario-page";

const fixture: ScenarioFixture = {
  name: "keyboard-focus-moves-to-legal-target",
  memory: 10,
  turnSeat: 0,
  turnCount: 2,
  isFirstPlayersFirstTurn: false,
  board: {
    0: {
      eggDeck: ["BT1-001"],
      hand: ["ST1-07", "ST22-12", "BT16-012"],
      deck: ["ST1-03", "ST1-03", "ST1-03"],
      security: ["ST1-03", "ST1-03"],
      battleArea: [
        { card: "ST1-12" },
        { card: "ST1-03", as: "rookie" },
        { card: "BT21-009", as: "linkHost" },
        { card: "BT1-014", as: "redMaterial" },
        { card: "BT1-051", as: "yellowMaterial" },
      ],
    },
    1: {
      deck: ["ST2-03", "ST2-03", "ST2-03"],
      security: ["ST2-03", "ST2-03"],
      battleArea: [{ card: "ST2-08" }, { card: "ST2-03", as: "suspended", suspended: true }],
    },
  },
};

async function openBoard(scenario: ScenarioPage) {
  const { page } = scenario;
  await stubCardArtwork(page);
  await page.addInitScript(() => localStorage.setItem("aegis.arena.input", "true"));
  const refs = await scenario.openFixture(fixture);
  await expect(page.getByRole("button", { name: /^end turn$/i })).toBeEnabled();
  return {
    refs,
    focusedPermanent: page.locator('[data-arena-focused="true"][data-permanent-id]'),
  };
}

async function chooseHandAction({ scenario, card, action }: { scenario: ScenarioPage; card: string; action: string }) {
  const { page } = scenario;
  await page
    .getByTestId("hand")
    .getByRole("button", { name: `Select ${card}`, exact: true })
    .focus();
  await page.keyboard.press("Enter");
  const button = page.getByRole("button", { name: action, exact: true });
  await expect(button).toBeVisible();
  await button.focus();
  await page.keyboard.press("Enter");
}

test("an attack moves focus to the suspended Digimon and then to security", async ({ scenario, page }) => {
  const { refs, focusedPermanent } = await openBoard(scenario);
  await page.locator(`[data-drop="perm-you"][data-id="${refs.permanentId("rookie")}"]`).focus();
  await page.keyboard.press("Enter");
  const attack = page.getByRole("button", { name: "Attack", exact: true });
  await attack.focus();
  await page.keyboard.press("Enter");
  await expect(focusedPermanent).toHaveAttribute("data-permanent-id", refs.permanentId("suspended"));

  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-arena-focused="true"]')).toHaveAttribute("aria-label", /^Opponent security/);
  await page.keyboard.press("Enter");
  await scenario.resolveUntil((state) => state.players[1]!.securityCount === 1 && !state.combatWindow);
});

test("a digivolution moves focus to a Digimon the card can go on", async ({ scenario, page }) => {
  const { refs, focusedPermanent } = await openBoard(scenario);
  await chooseHandAction({ scenario, card: "Greymon", action: "Digivolve" });
  await expect(focusedPermanent).toHaveAttribute("data-permanent-id", refs.permanentId("rookie"));
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await scenario.snapshot()).players[0]!.battleArea.map((permanent) => permanent.topCard.cardId))
    .toContain("ST1-07");
});

test("a link moves focus to a Digimon the card can link to", async ({ scenario, page }) => {
  const { refs, focusedPermanent } = await openBoard(scenario);
  await chooseHandAction({ scenario, card: "DoGatchmon", action: "Link" });
  await expect(focusedPermanent).toHaveAttribute("data-permanent-id", refs.permanentId("linkHost"));
  await page.keyboard.press("Enter");
  await expect
    .poll(
      async () =>
        (await scenario.snapshot()).players[0]!.battleArea.find(
          (permanent) => permanent.permanentId === refs.permanentId("linkHost"),
        )!.linked.length,
    )
    .toBe(1);
});

test("a DNA digivolution moves focus to a material and arrows reach the other one", async ({ scenario, page }) => {
  const { refs, focusedPermanent } = await openBoard(scenario);
  await chooseHandAction({ scenario, card: "Silphymon", action: "Digivolve" });
  await expect(focusedPermanent).toHaveAttribute("data-permanent-id", refs.permanentId("redMaterial"));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: /DNA Digivolution available/i })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(focusedPermanent).toHaveAttribute("data-permanent-id", refs.permanentId("yellowMaterial"));
});
