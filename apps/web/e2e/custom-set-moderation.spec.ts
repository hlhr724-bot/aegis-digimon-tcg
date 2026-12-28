import { expect } from "@playwright/test";
import { CustomMatchPage } from "./customCards/CustomMatchPage";
import { customCardsTest as test } from "./customCards/customCardsTest";
import { seedCustomSet } from "./customCards/seedCustomSet";

test("staff block a reported set and it can no longer start a match", async ({ api, signUp }) => {
  const author = await signUp({ name: "Set Author" });
  const reporter = await signUp({ name: "Set Reporter" });
  const staff = await signUp({ name: "Staff Member", isAdmin: true });
  const set = await seedCustomSet({
    api,
    account: author.account,
    page: author.page,
    name: "Embermon",
    setCode: "EMB",
  });
  const match = new CustomMatchPage(author.page);
  await match.openHub();

  await reporter.page.goto(`/community/custom/sets/${set.setId}`);
  await reporter.page.getByRole("button", { name: "Report set", exact: true }).click();
  await reporter.page.getByRole("radio", { name: "Art used without permission" }).check();
  await reporter.page.getByRole("textbox", { name: "Details (optional)" }).fill("This is my painting.");
  await reporter.page.getByRole("button", { name: "Send report", exact: true }).click();
  await expect(reporter.page.getByText("Report sent. Staff will review it.")).toBeVisible();

  await staff.page.goto("/admin/feedback");
  await staff.page.getByText("Reported custom sets (1)").click();
  await expect(staff.page.getByText("This is my painting.")).toBeVisible();
  await staff.page.getByRole("button", { name: "Block set", exact: true }).click();
  await staff.page.getByRole("button", { name: "Yes, block it", exact: true }).click();
  await expect(staff.page.getByText("Reported custom sets (0)")).toBeAttached();

  await match.chooseMode("Against the bot");
  await author.page.getByRole("button", { name: "Play the bot", exact: true }).click();
  await expect(author.page.getByText("You cannot play this version here")).toBeVisible();
  await reporter.page.reload();
  await expect(reporter.page.getByText("Set not available")).toBeVisible();
});
