import type { CustomQueueWaitingResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { expect } from "@playwright/test";
import { CustomMatchPage } from "./customCards/CustomMatchPage";
import { customCardsTest as test } from "./customCards/customCardsTest";
import { seedCustomDeck } from "./customCards/seedCustomDeck";
import { seedCustomSet } from "./customCards/seedCustomSet";

test("two players with different sets meet and see each other's cards", async ({ api, signUp }) => {
  const first = await signUp({ name: "Ember Tamer" });
  const second = await signUp({ name: "Frost Tamer" });
  await seedCustomSet({ api, account: first.account, page: first.page, name: "Embermon", setCode: "EMB" });
  await seedCustomSet({ api, account: second.account, page: second.page, name: "Frostmon", setCode: "FRO" });
  const matches = [new CustomMatchPage(first.page), new CustomMatchPage(second.page)] as const;
  await matches[0].joinQueue();
  await expect(first.page.getByText("No one else is waiting yet.")).toBeVisible();
  await matches[1].joinQueue();
  await Promise.all(matches.map((match) => match.keepHand()));
  await expect(matches[0].hand.getByRole("img", { name: "Embermon" }).first()).toBeVisible();
  await expect(matches[1].hand.getByRole("img", { name: "Frostmon" }).first()).toBeVisible();

  const names = ["Embermon", "Frostmon"] as const;
  const active = await Promise.any(
    matches.map(async (match, index) => {
      await match.waitForOwnTurn();
      return index;
    }),
  );
  for (const seat of [active, 1 - active]) {
    const [player, rival] = [matches[seat]!, matches[1 - seat]!];
    await player.playFromHand(names[seat]!);
    await expect(rival.opponentField.getByRole("img", { name: names[seat]! }).first()).toBeVisible();
    await expect(rival.opponentField.locator("[data-custom-mark]").first()).toBeVisible();
  }
});

test("the same-set limit only matches players with the same set and version", async ({ api, signUp }) => {
  const first = await signUp({ name: "Ember Tamer" });
  const second = await signUp({ name: "Frost Tamer" });
  const third = await signUp({ name: "Ember Fan" });
  const ember = await seedCustomSet({
    api,
    account: first.account,
    page: first.page,
    name: "Embermon",
    setCode: "EMB",
  });
  const frost = await seedCustomSet({
    api,
    account: second.account,
    page: second.page,
    name: "Frostmon",
    setCode: "FRO",
  });
  await api.request({
    account: third.account,
    method: "PUT",
    path: `/account/custom-sets/library/${ember.setId}`,
    body: { build: ember.build },
  });
  await seedCustomDeck({ api, account: third.account, set: ember });
  const [firstMatch, secondMatch, thirdMatch] = [first, second, third].map(({ page }) => new CustomMatchPage(page));
  const readWaiting = async () => {
    const { sets } = await api.request<CustomQueueWaitingResponse>({ path: "/community/custom-sets/queue" });
    return Object.fromEntries(sets.map(({ setId, waitingCount }) => [setId, waitingCount]));
  };

  await firstMatch!.joinQueue({ onlySameSet: true });
  await secondMatch!.joinQueue({ onlySameSet: true });
  await expect.poll(readWaiting).toEqual({ [ember.setId]: 1, [frost.setId]: 1 });

  await thirdMatch!.joinQueue({ onlySameSet: true });
  await Promise.all([firstMatch!.keepHand(), thirdMatch!.keepHand()]);
  await expect.poll(readWaiting).toEqual({ [frost.setId]: 1 });
  await expect(second.page.getByText("You only meet players with the same set and version.")).toBeVisible();
  await expect(second.page.getByText("No one else is waiting yet.")).toBeVisible();
});
