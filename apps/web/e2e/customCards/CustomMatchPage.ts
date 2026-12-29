import { expect, type Locator, type Page } from "@playwright/test";
import { GamePage } from "../game-page";

type QueueParams = { onlySameSet?: boolean };

export class CustomMatchPage {
  readonly game: GamePage;
  readonly hand: Locator;
  readonly ownField: Locator;
  readonly opponentField: Locator;

  constructor(readonly page: Page) {
    this.game = new GamePage(page);
    this.hand = page.getByTestId("hand");
    this.ownField = page.locator('[data-drop="perm-you"]');
    this.opponentField = page.locator('[data-drop="perm-opp"]');
  }

  async openHub(): Promise<void> {
    await this.page.goto("/play/custom");
    await expect(this.page.getByRole("region", { name: "Custom deck", exact: true })).toBeVisible();
  }

  async chooseMode(name: "Custom queue" | "Against the bot" | "Private room"): Promise<void> {
    await this.page
      .getByRole("group", { name: "How do you want to play?" })
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .click();
  }

  async joinQueue({ onlySameSet = false }: QueueParams = {}): Promise<void> {
    await this.openHub();
    await this.chooseMode("Custom queue");
    if (onlySameSet) {
      await this.page.getByRole("switch", { name: /^Only players with this set and version/ }).click();
    }
    await expect(
      this.page.getByText(
        onlySameSet
          ? "You only meet players with the same set and version."
          : "You can meet any fan-made set. Each player brings their own set.",
      ),
    ).toBeVisible();
    await this.page.getByRole("button", { name: "Enter queue", exact: true }).click();
  }

  async startBotMatch(): Promise<void> {
    await this.openHub();
    await this.chooseMode("Against the bot");
    await this.page.getByRole("button", { name: "Play the bot", exact: true }).click();
  }

  async keepHand(): Promise<void> {
    await this.page.getByRole("button", { name: /keep hand/i }).click({ timeout: 60_000 });
  }

  async waitForOwnTurn(): Promise<void> {
    await expect(this.page.getByRole("button", { name: /^end breeding$/i })).toBeEnabled({ timeout: 90_000 });
  }

  async playFromHand(name: string): Promise<void> {
    await this.waitForOwnTurn();
    await this.game.endBreeding();
    await this.hand
      .getByRole("button", { name: `Select ${name}` })
      .last()
      .click();
    await this.page.getByRole("button", { name: /play digimon/i }).click();
    await expect(this.ownField.getByRole("img", { name }).first()).toBeVisible();
  }

  async dragToBattleArea(name: string): Promise<Locator> {
    await this.waitForOwnTurn();
    await this.game.endBreeding();
    const confirmation = this.page.getByRole("dialog", { name: "Confirm action", exact: true });
    await expect(async () => {
      if (!(await confirmation.isVisible())) {
        await this.hand
          .getByRole("button", { name: `Select ${name}` })
          .last()
          .dragTo(this.page.locator('[data-drop="battle-you"]').first(), { timeout: 5_000 });
      }
      await expect(confirmation).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    return confirmation;
  }

  async surrender(): Promise<void> {
    await this.page.getByRole("button", { name: "Surrender", exact: true }).click();
    await this.page
      .getByRole("dialog", { name: "Surrender this match?" })
      .getByRole("button", { name: "Surrender", exact: true })
      .click();
  }
}
