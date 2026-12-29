import type { CustomDecksResponse } from "@aegis/shared/customCards/CustomDeckContracts";
import type { OwnCustomSet, OwnCustomSetsResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { expect, type Locator, type Page } from "@playwright/test";
import { RED_DECK } from "../../api/dist/engine/testDecks.js";
import { customCardsTest as test } from "./customCards/customCardsTest";

type CardParams = { page: Page; name: string; kind?: "Digi-Egg" };

async function openNewCard({ page, name, kind }: CardParams) {
  await page.getByRole("button", { name: "Add card", exact: true }).click();
  await page.getByRole("textbox", { name: "Card name", exact: true }).fill(name);
  if (kind) {
    await page.getByRole("button", { name: kind, exact: true }).click();
  }
}

async function saveCard(page: Page) {
  await page.getByRole("button", { name: "Save card", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Saved$/ })).toBeVisible();
}

test("a player makes, publishes and shares a set, then builds a deck with it", async ({ api, signUp, openPage }) => {
  const { page, account } = await signUp({ name: "Set Author" });
  await page.goto("/community/custom");
  await page.getByRole("button", { name: "New set", exact: true }).first().click();
  await page.getByRole("textbox", { name: "Set name", exact: true }).fill("Harbor Lights");
  await page.getByRole("button", { name: "Create set", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "Harbor Lights", exact: true })).toBeVisible();

  await openNewCard({ page, name: "Lanternmon" });
  await saveCard(page);
  await page.getByRole("link", { name: "Harbor Lights" }).click();

  await openNewCard({ page, name: "Wickmon", kind: "Digi-Egg" });
  await saveCard(page);
  await page.getByRole("link", { name: "Harbor Lights" }).click();

  await openNewCard({ page, name: "Beaconmon" });
  await page.getByRole("navigation", { name: "Card steps" }).getByRole("button", { name: "Art" }).click();
  await page.getByLabel("Image file", { exact: true }).setInputFiles({
    name: "beacon.png",
    mimeType: "image/png",
    buffer: await page.screenshot({ clip: { x: 0, y: 0, width: 600, height: 600 } }),
  });
  await expect(page.getByText("Image accepted")).toBeVisible();
  await saveCard(page);
  await page.getByRole("link", { name: "Harbor Lights" }).click();

  const { sets } = await api.request<OwnCustomSetsResponse>({ account, path: "/account/custom-sets" });
  const setId = sets[0]!.setId;
  const draft = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  expect(draft.publishBlockers).toEqual([]);
  expect(draft.cards.map(({ facts }) => facts.name)).toEqual(["Lanternmon", "Wickmon", "Beaconmon"]);
  expect(draft.cards[2]!.artImageHash).not.toBeNull();

  await page.getByRole("button", { name: "Publish v1", exact: true }).click();
  const publish = page.getByRole("dialog");
  await expect(publish.getByRole("heading", { name: "All checks passed" })).toBeVisible();
  await publish.getByRole("button", { name: "Next", exact: true }).click();
  await publish.getByRole("button", { name: "Publish v1", exact: true }).click();
  await expect(publish.getByRole("heading", { name: "v1 published" })).toBeVisible();
  const link = await publish.getByRole("textbox", { name: "Set link" }).inputValue();
  await publish.getByRole("button", { name: "Back to set", exact: true }).click();
  await expect(page.getByText("No changes since v1").first()).toBeVisible();

  const { page: visitor } = await openPage();
  await visitor.goto(link);
  await expect(visitor.getByRole("heading", { name: "Harbor Lights", exact: true })).toBeVisible();
  await expect(visitor.getByRole("button", { name: "View Lanternmon" })).toBeVisible();
  await expect(visitor.getByText("Aegis runs the effects of every card in this set.")).toBeVisible();

  await page.goto(`/decks/custom/new/${setId}`);
  await page.getByRole("textbox", { name: "Deck name" }).fill("Harbor Watch");
  for (const count of [0, 1, 2, 3]) {
    await page.getByRole("button", { name: `Add Lanternmon, ${count} in deck`, exact: true }).click();
  }
  await page.getByRole("button", { name: "Add Wickmon, 0 in deck", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search cards" }).fill("BT1-010");
  await page
    .getByRole("button", { name: /^Add Agumon, 0 in deck$/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeDisabled();
  await expect(page.getByText("Add 45 more main deck cards to play.")).toBeVisible();

  const { decks } = await api.request<CustomDecksResponse>({ account, path: "/account/custom-decks" });
  const deck = decks[0]!;
  expect(deck.mainDeck).toEqual(["#001", "#001", "#001", "#001", "BT1-010"]);
  expect(deck.eggDeck).toEqual(["#002"]);
  await api.request({
    account,
    method: "PUT",
    path: `/account/custom-decks/${deck.deckId}`,
    body: {
      setId,
      name: deck.name,
      mainDeck: [...deck.mainDeck.slice(0, 4), ...RED_DECK.mainDeck.slice(4)],
      eggDeck: deck.eggDeck,
    },
  });
  await page.reload();
  await page
    .getByRole("region", { name: "Your deck", exact: true })
    .getByRole("button", { name: "Play", exact: true })
    .click();
  await expect(page).toHaveURL(/\/play\/custom/);
  await expect(page.getByRole("region", { name: "Custom deck" })).toContainText("Harbor Watch");
  await expect(page.getByRole("button", { name: "Enter queue" })).toBeEnabled();
});

async function checkControls({ page, controls }: { page: Page; controls: Locator[] }) {
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    for (const dark of [true, false]) {
      await page.evaluate((value) => document.documentElement.classList.toggle("dark", value), dark);
      for (const control of controls) {
        await expect(control).toBeVisible();
        await expect
          .poll(() =>
            control.evaluate((element) => {
              const box = element.getBoundingClientRect();
              return box.left >= 0 && box.right <= innerWidth;
            }),
          )
          .toBe(true);
      }
    }
  }
}

test("an author completes an effect, edits its printed sentence and saves the matching action", async ({
  api,
  signUp,
}) => {
  const { page, account } = await signUp({ name: "Autocomplete Author" });
  const { setId } = await api.request<OwnCustomSet>({
    account,
    method: "POST",
    path: "/account/custom-sets",
    body: { setCode: "AUT", name: "Completion", description: "" },
  });
  await page.goto(`/community/custom/sets/${setId}/edit`);
  await openNewCard({ page, name: "Motionmon" });
  await page.getByRole("navigation", { name: "Card steps" }).getByRole("button", { name: "Effects" }).click();
  await page.getByRole("button", { name: "Add sentence", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Add sentence" });
  const field = dialog.getByRole("textbox", { name: "Effect" });
  const list = dialog.getByRole("listbox");
  await field.pressSequentially("[When M");
  await field.press("Tab");
  await expect(field).toHaveValue("[When Moving] ");
  await field.pressSequentially("<");
  const draw = list.getByRole("option", { name: "＜Draw 1＞", exact: true });
  await checkControls({ page, controls: [field, list, draw] });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.evaluate(() => document.documentElement.classList.toggle("dark", true));
  await field.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(list).toHaveCount(0);
  await field.pressSequentially("dr");
  await draw.click();
  await expect(field).toHaveValue("[When Moving] ＜Draw 1＞ ");
  await expect(field).toBeFocused();
  await dialog.getByRole("button", { name: "Add sentence", exact: true }).click();
  await expect(page.getByRole("button", { name: "Understood [When Moving] ＜Draw 1＞" })).toBeVisible();
  const edit = page.getByRole("button", { name: "Edit sentence", exact: true });
  await edit.click();
  const editor = page.getByRole("dialog", { name: "Edit sentence" });
  const printed = editor.getByRole("textbox", { name: "Effect" });
  await expect(printed).toBeFocused();
  await expect(printed).toHaveValue("[When Moving] ＜Draw 1＞");
  await printed.fill("[When Moving] <Draw 3");
  await printed.press("Enter");
  await expect(printed).toHaveValue("[When Moving] ＜Draw 3＞ ");
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("button", { name: "Understood [When Moving] ＜Draw 1＞" })).toBeVisible();
  await checkControls({ page, controls: [edit] });
  await page.getByRole("region", { name: "Effect", exact: true }).locator(".cc-sentence-text").click();
  await expect(printed).toBeFocused();
  await printed.fill("[When Moving] <Draw 2");
  await printed.press("Enter");
  await expect(printed).toHaveValue("[When Moving] ＜Draw 2＞ ");
  await editor.getByRole("button", { name: "Apply changes" }).click();
  await expect(page.getByRole("article", { name: "Effect 1", exact: true })).toContainText("Draw 2 cards");
  await page.getByRole("button", { name: "Yes, both say the same", exact: true }).click();
  await saveCard(page);
  const { cards } = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  expect(cards[0]!.facts.effectText).toBe("[When Moving] ＜Draw 2＞");
  expect(cards[0]!.scriptProblems).toEqual([]);
  expect(JSON.parse(cards[0]!.script ?? "null").effects).toMatchObject([
    { trigger: "WhenMoving", actions: [{ kind: "Draw", controller: "mine", amount: 2 }] },
  ]);
});

test("a move can draw without an official wording and another trigger can take an action directly", async ({
  api,
  signUp,
}) => {
  const { page, account } = await signUp({ name: "Movement Author" });
  const { setId } = await api.request<OwnCustomSet>({
    account,
    method: "POST",
    path: "/account/custom-sets",
    body: { setCode: "MOV", name: "Movement", description: "" },
  });
  await page.goto(`/community/custom/sets/${setId}/edit`);
  await openNewCard({ page, name: "Motionmon" });
  const effectText = "[When Moving] draw 1\n[On Deletion][Once Per Turn] Draw a few cards.";
  await page.getByRole("textbox", { name: "Effect", exact: true }).fill(effectText);
  await page.getByRole("navigation", { name: "Card steps" }).getByRole("button", { name: "Effects" }).click();
  const first = page.getByRole("article", { name: "Effect 1", exact: true });
  await expect(first).toContainText("When moving");
  await expect(first).toContainText("Draw 1 card");
  await expect(page.getByText("Not understood", { exact: true })).toHaveCount(0);
  const shortcut = page.getByRole("button", { name: "Draw 1 card", exact: true });
  await checkControls({ page, controls: [shortcut] });
  await shortcut.click();
  await expect(page.getByRole("article", { name: "Effect 2", exact: true })).toContainText("Draw 1 card");
  await page.getByRole("button", { name: "Yes, both say the same", exact: true }).click();
  await saveCard(page);
  const { cards } = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  expect(cards[0]!.facts.effectText).toBe(effectText);
  expect(cards[0]!.scriptProblems).toEqual([]);
  expect(JSON.parse(cards[0]!.script ?? "null").effects).toMatchObject([
    { trigger: "WhenMoving", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] },
    { trigger: "OnDeletion", frequency: "OncePerTurn", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] },
  ]);
});

test("an author can complete an unpriced DNA line without changing the rest of the card", async ({ api, signUp }) => {
  const { page, account } = await signUp({ name: "Fusion Author" });
  const { setId } = await api.request<OwnCustomSet>({
    account,
    method: "POST",
    path: "/account/custom-sets",
    body: { setCode: "TDE", name: "Tides", description: "" },
  });
  await page.goto(`/community/custom/sets/${setId}/edit`);
  await openNewCard({ page, name: "Tidemon" });
  const clause = "([DNA Digivolve] [North Tide] + [South Tide])";
  await page.getByRole("textbox", { name: "Effect", exact: true }).fill(clause + "\n[On Play] Gain 1 memory.");
  await page.getByRole("navigation", { name: "Card steps" }).getByRole("button", { name: "Effects" }).click();
  const preview = page.getByText("([DNA Digivolve] [North Tide] + [South Tide]: Cost 0)", { exact: true });
  const apply = page.getByRole("button", { name: "Add a digivolution cost" });
  await expect(page.getByRole("spinbutton", { name: "Memory cost" })).toHaveCount(0);
  await expect(apply).toBeEnabled();
  await checkControls({ page, controls: [preview, apply] });
  await apply.click();
  await expect(apply).toHaveCount(0);
  await page.getByRole("button", { name: "Yes, both say the same", exact: true }).click();
  await saveCard(page);
  const { cards } = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  expect(cards[0]!.facts.effectText).toBe(
    "([DNA Digivolve] [North Tide] + [South Tide]: Cost 0)\n[On Play] Gain 1 memory.",
  );
  expect(JSON.parse(cards[0]!.script ?? "null")).toMatchObject({
    dnaDigivolveRequirement: [{ cost: 0 }],
    effects: [{ trigger: "OnPlay", actions: [{ kind: "GainMemory" }] }],
  });
});

test("a card runs automatically once its author confirms the effect Aegis read", async ({ api, signUp }) => {
  const { page, account } = await signUp({ name: "Effect Author" });
  const { setId } = await api.request<OwnCustomSet>({
    account,
    method: "POST",
    path: "/account/custom-sets",
    body: { setCode: "HRB", name: "Harbor Lights", description: "" },
  });
  await page.goto(`/community/custom/sets/${setId}/edit`);
  await openNewCard({ page, name: "Signalmon" });
  await page.getByRole("textbox", { name: "Effect", exact: true }).fill("[On Play] Gain 1 memory.");
  await page.getByRole("navigation", { name: "Card steps" }).getByRole("button", { name: "Effects" }).click();
  await page.getByRole("button", { name: "Yes, both say the same", exact: true }).click();
  await saveCard(page);

  const { cards } = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  expect(cards[0]!.scriptProblems).toEqual([]);
  expect(JSON.parse(cards[0]!.script ?? "null")).toMatchObject({
    effects: [{ trigger: "OnPlay", actions: [{ kind: "GainMemory" }] }],
  });
});
