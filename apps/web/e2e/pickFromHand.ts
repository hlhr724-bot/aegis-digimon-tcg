import { expect, type Page } from "@playwright/test";

export async function pickFromHand(page: Page, name: string): Promise<void> {
  const selection = page.getByRole("region", { name: "Hand selection", exact: true });
  await expect(selection).toBeVisible();
  const card = page.getByTestId("hand").getByRole("button", { name: `Pick ${name}`, exact: true });
  await card.focus();
  await card.press("Enter");
  await selection.getByRole("button", { name: "End Selection", exact: true }).click();
}
