import type { CustomDecksResponse } from "@aegis/shared/customCards/CustomDeckContracts";
import type { OwnCustomSet, OwnCustomSetsResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { expect, type Locator, type Page } from "@playwright/test";
import { RED_DECK } from "../../api/dist/engine/testDecks.js";
import { customCardsTest as test } from "./customCards/customCardsTest";
import type { MemoryAccount, MemoryApi } from "@e2e/customCards/startMemoryApi";

type ReviewSetParams = { api: MemoryApi; account: MemoryAccount };
type EffectEditorParams = { page: Page; effectText: string };

async function createReviewSet({ api, account }: ReviewSetParams) {
  return api.request<OwnCustomSet>({
    account,
    method: "POST",
    path: "/account/custom-sets",
    body: { name: "Lab Review", setCode: "LBR", description: "" },
  });
}

async function openEffectEditor({ page, effectText }: EffectEditorParams) {
  await page.goto("/community/custom/lab");
  await page.getByRole("button", { name: "Add card: Lab Review" }).click();
  await page.getByRole("textbox", { name: "Card name", exact: true }).fill("Motionmon");
  await page.getByRole("textbox", { name: "Effect", exact: true }).fill(effectText);
  const steps = page.getByRole("navigation", { name: "Card steps" });
  await steps.getByRole("button", { name: "Effects" }).click();
  return steps;
}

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

  await page.getByRole("link", { name: "Card Lab", exact: true }).click();
  const addCard = page.getByRole("button", { name: "Add card: Harbor Lights" });
  await checkControls({
    page,
    controls: [
      addCard,
      page.getByRole("button", { name: "Edit set: Harbor Lights" }),
      page.getByRole("button", { name: "Create set", exact: true }),
      page.getByRole("link", { name: "Browse sets", exact: true }),
    ],
  });
  await addCard.click();
  await page.getByRole("textbox", { name: "Card name", exact: true }).fill("Lanternmon");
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

  await page.getByRole("link", { name: "Card Lab", exact: true }).click();
  await page.getByRole("button", { name: "Build deck", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/decks/custom/new/${setId}$`));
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
  await expect(page.getByRole("article", { name: "Effect 1", exact: true })).toContainText("Draw 1 card");
  await page.getByRole("button", { name: "Add sentence", exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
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
  await expect(page.getByRole("article", { name: "Effect 1", exact: true })).toContainText("Draw 1 card");
  await checkControls({ page, controls: [edit] });
  await page.getByRole("region", { name: "Effect", exact: true }).locator(".cc-sentence-text").click();
  await expect(printed).toBeFocused();
  await printed.fill("[When Moving] <Draw 2");
  await printed.press("Enter");
  await expect(printed).toHaveValue("[When Moving] ＜Draw 2＞ ");
  await editor.getByRole("button", { name: "Apply changes" }).click();
  await expect(page.getByRole("article", { name: "Effect 1", exact: true })).toContainText("Draw 2 cards");
  const amount = page.getByRole("button", { name: "Change: 2", exact: true });
  await amount.click();
  await page.getByRole("button", { name: "More: Cards to draw" }).click();
  await page.getByRole("button", { name: "Use this value" }).click();
  const sentence = page.getByRole("region", { name: "Effect", exact: true }).locator(".cc-sentence-text");
  await expect(sentence).toContainText("[When Moving] ＜Draw 3＞");
  await expect(page.getByText("Text updated", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(sentence).toContainText("[When Moving] ＜Draw 2＞");
  await page.setViewportSize({ width: 360, height: 800 });
  await amount.click();
  await page.getByRole("button", { name: "More: Cards to draw" }).click();
  await page.getByRole("button", { name: "Use this value" }).click();
  await expect(sentence).toContainText("[When Moving] ＜Draw 3＞");
  await page.getByRole("button", { name: "Confirm effects", exact: true }).click();
  const steps = page.getByRole("navigation", { name: "Card steps" });
  await steps.getByRole("button", { name: "Details" }).click();
  await expect(page.getByRole("textbox", { name: "Effect", exact: true })).toHaveValue("[When Moving] ＜Draw 3＞");
  await steps.getByRole("button", { name: "Check" }).click();
  const finish = page.getByRole("button", { name: "Save and return", exact: true });
  await checkControls({ page, controls: [finish] });
  await finish.click();
  await expect(page.getByRole("heading", { name: "Completion", exact: true })).toBeVisible();
  const { cards } = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  expect(cards[0]!.facts.effectText).toBe("[When Moving] ＜Draw 3＞");
  expect(cards[0]!.scriptProblems).toEqual([]);
  expect(JSON.parse(cards[0]!.script ?? "null").effects).toMatchObject([
    { trigger: "WhenMoving", actions: [{ kind: "Draw", controller: "mine", amount: 3 }] },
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
  await expect(first).toContainText("[When Moving]");
  await expect(first).toContainText("Draw 1 card");
  await expect(page.getByText("Not understood", { exact: true })).toHaveCount(0);
  const shortcut = page.getByRole("button", { name: "Draw 1 card", exact: true });
  await checkControls({ page, controls: [shortcut] });
  await shortcut.click();
  await expect(page.getByRole("article", { name: "Effect 2", exact: true })).toContainText("Draw 1 card");
  await page.getByRole("button", { name: "Confirm effects", exact: true }).click();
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
  await page.getByRole("button", { name: "Confirm effects", exact: true }).click();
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
  const options = page.getByRole("button", { name: "Options", exact: true });
  const addSentence = page.getByRole("button", { name: "Add sentence", exact: true });
  const confirm = page.getByRole("button", { name: "Confirm effects", exact: true });
  await expect(addSentence).toHaveCount(1);
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  await expect(confirm).toBeEnabled();
  await options.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Edit the text" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Copy from an official card" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "JSON (advanced)" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Script JSON", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close JSON" }).click();
  const effect = page.getByRole("article", { name: "Effect 1", exact: true });
  await checkControls({ page, controls: [options, effect, addSentence, confirm] });
  await confirm.click();
  await saveCard(page);

  const { cards } = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  expect(cards[0]!.scriptProblems).toEqual([]);
  expect(JSON.parse(cards[0]!.script ?? "null")).toMatchObject({
    effects: [{ trigger: "OnPlay", actions: [{ kind: "GainMemory" }] }],
  });
});

test("an author edits the card face and its effects at desktop and phone widths", async ({ api, signUp }) => {
  const { page, account } = await signUp({ name: "Card Designer" });
  const { setId } = await api.request<OwnCustomSet>({
    account,
    method: "POST",
    path: "/account/custom-sets",
    body: { setCode: "INK", name: "Ink Garden", description: "" },
  });
  await page.setViewportSize({ width: 1360, height: 920 });
  await page.goto(`/community/custom/sets/${setId}/edit`);
  await page.getByRole("button", { name: "Add card", exact: true }).click();
  const face = page.getByRole("region", { name: "Card preview" });
  const name = face.getByRole("textbox", { name: "Card name", exact: true });
  const creator = face.getByRole("textbox", { name: "Creator name", exact: true });
  const dp = face.getByRole("textbox", { name: "DP", exact: true });
  const cost = face.getByRole("textbox", { name: "Play cost", exact: true });
  const level = face.getByRole("textbox", { name: "Level", exact: true });
  const effect = face.getByRole("button", { name: "Edit Effect", exact: true });
  const inherited = face.getByRole("button", { name: "Edit Inherited effect", exact: true });
  const purple = face.getByRole("button", { name: "Purple", exact: true });
  await expect(face.getByRole("img", { name: "INK-001" })).toBeVisible();
  await name.click();
  await name.fill("Inkmon");
  await expect(face.getByRole("img", { name: "Inkmon INK-001" })).toBeVisible();
  await cost.click();
  await cost.fill("5");
  await cost.press("Enter");
  await dp.click();
  await face.getByRole("button", { name: "More: DP" }).click();
  await expect(dp).toHaveValue("3000");
  await dp.fill("6000");
  await dp.press("Enter");
  await level.click();
  await level.fill("4");
  await level.press("Enter");
  await purple.click();
  await face.getByRole("button", { name: "Red", exact: true }).click();
  await face.getByRole("button", { name: "Black", exact: true }).click();
  await expect(purple).toHaveAttribute("aria-pressed", "true");
  await creator.click();
  await expect(creator).toBeFocused();
  await expect(creator).toHaveAttribute("placeholder", "CUSTOM");
  await creator.fill("Maré Azul");
  await creator.press("Enter");
  const traits = page.getByText(/^Traits/);
  await traits.click();
  const form = page.getByLabel("Form", { exact: true });
  await form.fill("Champion");
  await traits.click();
  await face.getByRole("button", { name: "Edit Traits", exact: true }).click();
  await expect(form).toBeFocused();
  await traits.click();
  await face.getByRole("button", { name: "Open the card preview" }).click();
  const preview = page.getByRole("dialog", { name: "Card preview" });
  await expect(preview).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toHaveCount(0);
  await effect.click();
  const text = page.getByRole("textbox", { name: "Effect", exact: true });
  await expect(text).toBeFocused();
  await text.fill("[On Play] <dra");
  await text.press("Enter");
  await expect(text).toHaveValue("[On Play] ＜Draw 1＞ ");
  await text.blur();
  await checkControls({ page, controls: [name, creator, level, dp, cost, purple, effect, inherited] });
  const evolution = face.getByRole("button", { name: "Edit Digivolution costs" });
  const addCost = page.getByRole("button", { name: "Add a digivolution cost" });
  await evolution.click();
  await addCost.click();
  const memoryCosts = page.getByRole("textbox", { name: "Memory cost", exact: true });
  await memoryCosts.first().fill("4");
  await addCost.click();
  await expect(memoryCosts.nth(1)).toHaveValue("4");
  const levels = page.getByText(/^Digivolution costs/);
  await expect(levels).toHaveText(/^Digivolution costs\s*Lv\.3$/);
  await levels.click();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => document.documentElement.classList.toggle("dark", true));
  await creator.click();
  await expect(creator).toHaveValue("Maré Azul");
  await creator.fill("Maré Roxa");
  await creator.press("Enter");
  await inherited.click();
  const sheet = page.getByRole("dialog", { name: "Card text" });
  const field = sheet.getByRole("textbox", { name: "Inherited effect", exact: true });
  await expect(field).toBeFocused();
  await field.fill("[When Attacking] Gain 1 memory.");
  await sheet.getByRole("button", { name: "Done" }).click();
  await evolution.click();
  const secondCost = memoryCosts.nth(1);
  await secondCost.fill("3");
  await secondCost.press("Enter");
  await levels.click();
  await evolution.locator(".cc-face-evo-strip").click();
  await expect(secondCost).toHaveValue("3");
  await saveCard(page);
  const { cards } = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  expect(cards[0]!.facts).toMatchObject({
    name: "Inkmon",
    creatorName: "Maré Roxa",
    form: "Champion",
    dp: 6000,
    playCost: 5,
    level: 4,
    colors: ["Purple", "Black"],
    effectText: "[On Play] ＜Draw 1＞",
    inheritedEffectText: "[When Attacking] Gain 1 memory.",
    evoCosts: [
      { color: "Purple", level: 3, memoryCost: 4 },
      { color: "Black", level: 3, memoryCost: 3 },
    ],
  });
  await page.reload();
  await expect(creator).toHaveValue("Maré Roxa");
  await creator.click();
  await creator.clear();
  await creator.press("Enter");
  await saveCard(page);
  const saved = await api.request<OwnCustomSet>({ account, path: `/account/custom-sets/${setId}` });
  expect(saved.cards[0]!.facts).not.toHaveProperty("creatorName");
});

test("the inherited thumbnail can be reframed without moving the main art", async ({ api, signUp }) => {
  const { page, account } = await signUp({ name: "Art Designer" });
  const { setId } = await api.request<OwnCustomSet>({
    account,
    method: "POST",
    path: "/account/custom-sets",
    body: { setCode: "ART", name: "Tricolor", description: "" },
  });
  await page.setViewportSize({ width: 1360, height: 920 });
  await page.goto(`/community/custom/sets/${setId}/edit`);
  await openNewCard({ page, name: "Prismon" });
  const face = page.getByRole("region", { name: "Card preview" });
  const thumbnail = face.getByRole("button", { name: "Inherited effect image" });
  const steps = page.getByRole("navigation", { name: "Card steps" });
  const dialog = page.getByRole("dialog", { name: "Inherited effect image" });
  const zoom = dialog.getByRole("slider", { name: "Zoom" });
  await expect(thumbnail).toHaveCount(0);
  await steps.getByRole("button", { name: "Art" }).click();
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 600;
    const context = canvas.getContext("2d")!;
    ["#ff0000", "#00ff00", "#0000ff"].forEach((color, column) => {
      context.fillStyle = color;
      context.fillRect(column * 200, 0, 200, 600);
    });
    return canvas.toDataURL().split(",")[1]!;
  });
  await page.getByLabel("Image file", { exact: true }).setInputFiles({
    name: "stripes.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await expect(page.getByText("Image accepted")).toBeVisible();
  await page.getByRole("button", { name: "Inherited effect image" }).click();
  await zoom.press("End");
  await dialog.getByRole("slider", { name: "Move left or right" }).press("End");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("slider", { name: "Zoom" })).toHaveValue("1");
  await steps.getByRole("button", { name: "Details" }).click();
  const readColors = () =>
    face.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
      const channel = (x: number, y: number) => {
        const pixel = canvas.getContext("2d")!.getImageData(canvas.width * x, canvas.height * y, 1, 1).data;
        return pixel.findIndex((value) => value > 220);
      };
      return [channel(0.5, 0.38), channel(0.138, 0.935)];
    });
  await expect.poll(readColors).toEqual([1, 2]);
  await saveCard(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await page.evaluate(() => document.documentElement.classList.toggle("dark", true));
  await expect.poll(readColors).toEqual([1, 2]);
  await thumbnail.click();
  await expect(zoom).toHaveValue("3");
  await expect(dialog.getByRole("button", { name: "Done" })).toBeEnabled();
  await dialog.getByRole("button", { name: "Reset" }).click();
  await expect(zoom).toHaveValue("1");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await thumbnail.click();
  await expect(zoom).toHaveValue("3");
  const stage = dialog.getByRole("img", { name: "Inherited effect image" });
  await expect(dialog.getByRole("button", { name: "Done" })).toBeEnabled();
  const bounds = (await stage.boundingBox())!;
  await stage.hover({ position: { x: 8, y: 20 } });
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width - 8, bounds.y + 20);
  await page.mouse.up();
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect.poll(readColors).toEqual([1, 1]);
});

test("editing an alternate digivolution cost updates both the card text and the saved requirement", async ({
  api,
  signUp,
}) => {
  const { page, account } = await signUp({ name: "Cost Check", width: 1330, height: 880 });
  const { setId } = await createReviewSet({ api, account });
  await openEffectEditor({ page, effectText: "[Digivolve] [Mournmon]: Cost 3" });
  const value = page.getByRole("button", { name: "Change: 3", exact: true });
  await expect(value).toBeVisible({ timeout: 10000 });
  await value.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /^Less:/ }).click();
  await dialog.getByRole("button", { name: "Use this value" }).click();
  await expect(page.getByRole("button", { name: "Change: 2", exact: true })).toBeVisible();
  await expect(page.locator(".cc-sentence-text").first()).toContainText("Cost 2");
  await expect(page.getByText("Check the printed text", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Confirm effects", exact: true }).click();
  await saveCard(page);
  const set = await api.request<OwnCustomSet>({ account, path: "/account/custom-sets/" + setId });
  expect(set.cards[0]!.facts.effectText).toContain("Cost 2");
  expect(JSON.parse(set.cards[0]!.script!)).toMatchObject({ digivolutionRequirement: [{ cost: 2 }] });
});

test("testing a new card against the bot creates a private preview and opens a playable deck editor", async ({
  api,
  signUp,
}) => {
  const { page, account } = await signUp({ name: "Preview Check", width: 1330, height: 880 });
  const { setId } = await createReviewSet({ api, account });
  const steps = await openEffectEditor({ page, effectText: "[On Play] Gain 1 memory." });
  await page.getByRole("button", { name: "Confirm effects", exact: true }).click();
  await steps.getByRole("button", { name: "Check" }).click();
  await page.getByRole("button", { name: "Test against the bot", exact: true }).click();
  await expect(page.getByText("You have no deck for this set", { exact: true })).toBeVisible();
  const set = await api.request<OwnCustomSet>({ account, path: "/account/custom-sets/" + setId });
  expect(set.cards[0]!.facts.name).toBe("Motionmon");
  expect(set.builds).toMatchObject([{ kind: "preview", cardCount: 1 }]);
  await page.getByRole("link", { name: "Build deck", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/community/custom/sets/${setId}/decks/new$`));
  await expect(page.getByRole("textbox", { name: "Deck name" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Motionmon, 0 in deck", exact: true })).toBeVisible();
});

test("a second tab keeps its draft without overwriting or deleting the newer card", async ({ api, signUp }) => {
  const { page, context, account } = await signUp({ name: "Two Editors" });
  const { setId } = await createReviewSet({ api, account });
  await page.goto("/community/custom/sets/" + setId + "/edit");
  await openNewCard({ page, name: "Motionmon" });
  await saveCard(page);
  const other = await context.newPage();
  await other.goto(page.url());
  const otherName = other.getByRole("textbox", { name: "Card name", exact: true });
  await expect(otherName).toHaveValue("Motionmon");
  await otherName.fill("Other draft");
  await page.getByRole("textbox", { name: "Card name", exact: true }).fill("Newer card");
  await saveCard(page);
  await other.getByRole("button", { name: "Save card", exact: true }).click();
  await expect(other.getByText(/This card changed\. Reload the set before saving again\./)).toBeVisible();
  await expect(otherName).toHaveValue("Other draft");
  await other.getByRole("button", { name: "Delete card", exact: true }).click();
  const deletion = other.getByRole("dialog", { name: /Delete/ });
  await deletion.getByRole("button", { name: "Delete card", exact: true }).click();
  await expect(deletion.getByText(/This card changed\. Reload the set before saving again\./)).toBeVisible();
  const set = await api.request<OwnCustomSet>({ account, path: "/account/custom-sets/" + setId });
  expect(set.cards[0]!.facts.name).toBe("Newer card");
  await other.close();
});

test("batch image generation skips a card deleted in another tab", async ({ api, signUp }) => {
  const { page, account } = await signUp({ name: "Image Check", width: 1330, height: 880 });
  const { setId } = await createReviewSet({ api, account });
  const path = "/account/custom-sets/" + setId;
  const cardPath = path + "/cards/1";
  const facts = {
    name: "Motionmon",
    kind: "Digimon",
    colors: ["Purple"],
    level: 3,
    playCost: 3,
    dp: 2000,
    evoCosts: [],
    attributes: [],
    types: [],
  };
  const created = await api.request<OwnCustomSet>({
    account,
    method: "POST",
    path: path + "/cards",
    body: { cards: [facts] },
  });
  await page.goto("/community/custom/sets/" + setId + "/edit");
  await page.route("**" + cardPath, async (route) => {
    if (route.request().method() === "PUT") {
      await api.request({
        account,
        method: "DELETE",
        path: cardPath,
        body: { expectedUpdatedAt: created.cards[0]!.updatedAt },
      });
      const removed = await api.request<OwnCustomSet>({ account, path });
      expect(removed.cards).toHaveLength(0);
    }
    await route.continue();
  });
  const save = page.waitForResponse((r) => r.url().endsWith(cardPath) && r.request().method() === "PUT");
  await page.getByRole("button", { name: /Make card images/ }).click();
  const response = await save;
  expect(response.status()).toBe(409);
  await expect(page.getByRole("dialog", { name: "Make card images" })).toHaveCount(0);
  const after = await api.request<OwnCustomSet>({ account, path });
  expect(after.cards).toHaveLength(0);
  expect(after.retiredCardNumbers).toEqual([1]);
});
