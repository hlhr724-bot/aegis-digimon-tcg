import { expect } from "@playwright/test";
import { CustomMatchPage } from "./customCards/CustomMatchPage";
import { customCardsTest as test } from "./customCards/customCardsTest";
import { seedCustomSet } from "./customCards/seedCustomSet";

test("a player plays a custom card against the bot and watches the replay", async ({ api, signUp }) => {
  const { page, account } = await signUp({ name: "Bot Challenger" });
  await seedCustomSet({ api, account, page, name: "Embermon", setCode: "EMB" });
  const match = new CustomMatchPage(page);
  await match.startBotMatch();
  await match.keepHand();
  await expect(match.hand.locator("[data-custom-mark]").first()).toBeVisible();
  await match.playFromHand("Embermon");
  await expect(match.ownField.locator("[data-custom-mark]").first()).toBeVisible();

  await match.surrender();
  await expect(page.getByRole("dialog", { name: "Defeat", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saved on this device" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  const href = await page.getByRole("link", { name: "Watch now" }).getAttribute("href");
  await page.goto(href!);
  await page.getByRole("button", { name: "Go to end", exact: true }).click();
  await expect(page.getByText("Replay finished", { exact: true })).toBeVisible();
  await expect(match.ownField.getByRole("img", { name: "Embermon" }).first()).toBeVisible();
  await expect(match.ownField.locator("[data-custom-mark]").first()).toBeVisible();
});
