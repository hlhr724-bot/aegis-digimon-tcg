import { expect } from "@playwright/test";
import { CustomMatchPage } from "./customCards/CustomMatchPage";
import { customCardsTest as test } from "./customCards/customCardsTest";
import { seedCustomSet } from "./customCards/seedCustomSet";

test("the play confirmation keeps the custom mark inside the card thumbnail", async ({ api, signUp }) => {
  const { page, account } = await signUp({ name: "Careful Player" });
  await seedCustomSet({ api, account, page, name: "Embermon", setCode: "EMB" });
  const match = new CustomMatchPage(page);
  await match.startBotMatch();
  await match.keepHand();
  const confirmation = await match.dragToBattleArea("Embermon");
  const mark = (await confirmation.locator("[data-custom-mark]").boundingBox())!;
  const thumbnail = (await confirmation.locator(".mobile-prompt-art").boundingBox())!;
  expect(mark.x).toBeGreaterThanOrEqual(thumbnail.x);
  expect(mark.y).toBeGreaterThanOrEqual(thumbnail.y);
  expect(mark.x + mark.width).toBeLessThanOrEqual(thumbnail.x + thumbnail.width);
  expect(mark.y + mark.height).toBeLessThanOrEqual(thumbnail.y + thumbnail.height);
});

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
