import type { Browser, BrowserContext, Page } from "@playwright/test";
import type { MemoryAccount } from "./startMemoryApi";

type Params = { browser: Browser; account?: MemoryAccount; width?: number; height?: number; isDark?: boolean };

export type Player = { context: BrowserContext; page: Page };

const PLACEHOLDER_CARD =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 430 600"><rect width="430" height="600" fill="#64748b"/></svg>';

export async function openPlayer({
  browser,
  account,
  width = 1440,
  height = 1000,
  isDark = false,
}: Params): Promise<Player> {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.route(
    (url) => url.protocol.startsWith("http") && url.hostname !== "127.0.0.1",
    (route) => route.abort(),
  );
  await context.route("**/assets/card-images/**", (route) =>
    route.fulfill({ contentType: "image/svg+xml", body: PLACEHOLDER_CARD }),
  );
  if (account) {
    await context.addCookies([
      { name: "aegis_session", value: account.sessionId, domain: "127.0.0.1", path: "/", httpOnly: true },
    ]);
  }
  const page = await context.newPage();
  await page.addInitScript((darkMode) => {
    localStorage.setItem("aegis:locale", "en");
    localStorage.setItem("aegis:darkMode", String(darkMode));
  }, isDark);
  return { context, page };
}
