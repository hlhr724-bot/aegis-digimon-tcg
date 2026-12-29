import { expect } from "@playwright/test";
import { CustomMatchPage } from "./customCards/CustomMatchPage";
import { customCardsTest as test } from "./customCards/customCardsTest";
import { seedCustomDeck } from "./customCards/seedCustomDeck";
import { seedCustomSet } from "./customCards/seedCustomSet";

test("a guest joins a custom private room with its code", async ({ api, signUp }) => {
  const host = await signUp({ name: "Room Host" });
  const guest = await signUp({ name: "Room Guest" });
  const set = await seedCustomSet({ api, account: host.account, page: host.page, name: "Embermon", setCode: "EMB" });
  await seedCustomDeck({ api, account: guest.account, set });
  const matches = [new CustomMatchPage(host.page), new CustomMatchPage(guest.page)] as const;
  await matches[0].openHub();
  await matches[0].chooseMode("Private Match");
  await host.page.getByRole("button", { name: "Create room", exact: true }).click();
  await expect(host.page.getByText("This room uses v1.")).toBeVisible();
  await expect(host.page.locator(".room-invite__tile")).toHaveCount(6);
  const code = (await host.page.locator(".room-invite__tile").allInnerTexts()).join("");

  await guest.page.goto("/play/custom");
  await matches[1].chooseMode("Private Match");
  await guest.page.getByRole("textbox", { name: "Room code" }).fill(code);
  await guest.page.getByRole("button", { name: "Join room", exact: true }).click();
  await expect(guest.page.getByText("10 Scripted cards, 0 Manual cards. This room uses v1.")).toBeVisible();
  await guest.page.getByRole("button", { name: "Accept and join", exact: true }).click();
  await guest.page.getByRole("radio", { name: new RegExp(set.deckName) }).click();
  await guest.page.getByRole("button", { name: "Join room", exact: true }).click();

  await Promise.all(matches.map((match) => match.keepHand()));
  for (const match of matches) {
    await expect(match.hand.getByRole("img", { name: "Embermon" }).first()).toBeVisible();
    await expect(match.hand.locator("[data-custom-mark]").first()).toBeVisible();
  }
});
