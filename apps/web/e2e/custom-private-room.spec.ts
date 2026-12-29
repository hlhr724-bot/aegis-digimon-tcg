import type { CustomDecksResponse } from "@aegis/shared/customCards/CustomDeckContracts";
import { RED_DECK } from "../../api/dist/engine/testDecks.js";
import { expect } from "@playwright/test";
import type { PrivateRoomRules } from "@/net/client";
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

test("a custom room keeps hands hidden after the official format let spectators see them", async ({ api, signUp }) => {
  const { page, account } = await signUp({ name: "Room Host" });
  await seedCustomSet({ api, account, page, name: "Embermon", setCode: "EMB" });
  await page.goto("/play");
  await page.getByRole("button", { name: /^Private Match/ }).click();
  await page.getByText("Advanced settings", { exact: true }).click();
  const handsSwitch = page.getByRole("switch", { name: "Spectators can see hands", exact: true });
  await handsSwitch.click();
  await expect(handsSwitch).toHaveAttribute("aria-checked", "true");
  await page.getByRole("radio", { name: "Custom", exact: true }).click();
  await expect(handsSwitch).toHaveCount(0);
  const roomRequest = page.waitForRequest((request) => request.url().includes("/matchmake/create/"));
  await page.getByRole("button", { name: "Create room", exact: true }).click();
  expect((await roomRequest).postDataJSON()).not.toHaveProperty("spectatorsSeeHands");
  const tiles = page.locator(".room-invite__tile");
  await expect(tiles).toHaveCount(6);
  const roomCode = (await tiles.allInnerTexts()).join("");
  const room = await api.request<PrivateRoomRules>({ method: "POST", path: "/room/lookup", body: { roomCode } });
  expect(room.customBuild).toBeTruthy();
  expect(room).not.toHaveProperty("spectatorsSeeHands");
});

test("finishing a deck after reloading the editor returns the guest to the same invitation", async ({
  api,
  signUp,
}) => {
  const host = await signUp({ name: "Room Host" });
  const { page, account } = await signUp({ name: "Deck Builder" });
  const set = await seedCustomSet({ api, account: host.account, page: host.page, name: "Embermon", setCode: "EMB" });
  const match = new CustomMatchPage(host.page);
  await match.openHub();
  await match.chooseMode("Private Match");
  await host.page.getByRole("button", { name: "Create room", exact: true }).click();
  const tiles = host.page.locator(".room-invite__tile");
  await expect(tiles).toHaveCount(6);
  const code = (await tiles.allInnerTexts()).join("");
  const invite = "/play/custom/rooms/" + code;
  await page.goto(invite);
  await page.getByRole("button", { name: "Accept and join", exact: true }).click();
  await page.getByRole("link", { name: "Build deck", exact: true }).click();
  await page.getByRole("textbox", { name: "Deck name" }).fill("Room deck");
  await page.getByRole("button", { name: "Add Embermon 1, 0 in deck", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeDisabled();
  const { decks } = await api.request<CustomDecksResponse>({ account, path: "/account/custom-decks" });
  const deck = decks[0]!;
  await api.request({
    account,
    method: "PUT",
    path: "/account/custom-decks/" + deck.deckId,
    body: {
      setId: set.setId,
      name: deck.name,
      mainDeck: [...deck.mainDeck, ...RED_DECK.mainDeck.slice(2)],
      eggDeck: [],
    },
  });
  await page.reload();
  await page.getByRole("button", { name: "Add Embermon 1, 1 in deck", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(invite);
  await expect(page.getByRole("radio", { name: /Room deck/ })).toBeChecked();
  await expect(page.getByRole("button", { name: "Join room", exact: true })).toBeEnabled();
});
