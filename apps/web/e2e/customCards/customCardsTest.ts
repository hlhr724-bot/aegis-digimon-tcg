import { test as base } from "@playwright/test";
import { openPlayer, type Player } from "./openPlayer";
import { startMemoryApi, type MemoryAccount, type MemoryApi } from "./startMemoryApi";

type OpenParams = Omit<Parameters<typeof openPlayer>[0], "browser">;
type Fixtures = {
  api: MemoryApi;
  openPage: (params?: OpenParams) => Promise<Player>;
  signUp: (params: OpenParams & { name: string; isAdmin?: boolean }) => Promise<Player & { account: MemoryAccount }>;
};

const MULTI_PLAYER_TIMEOUT_MS = 300_000;

export const customCardsTest = base.extend<Fixtures>({
  api: async ({ browserName: _browserName }, use, testInfo) => {
    testInfo.setTimeout(MULTI_PLAYER_TIMEOUT_MS);
    const api = await startMemoryApi();
    try {
      await use(api);
    } finally {
      await api.close();
    }
  },
  openPage: async ({ browser, api: _api }, use) => {
    const players: Player[] = [];
    await use(async (params = {}) => {
      const player = await openPlayer({ browser, ...params });
      players.push(player);
      return player;
    });
    for (const { context } of players) {
      await context.close();
    }
  },
  signUp: async ({ api, openPage }, use) => {
    await use(async ({ name, isAdmin, ...params }) => {
      const account = await api.createAccount({ name, isAdmin });
      return { account, ...(await openPage({ ...params, account })) };
    });
  },
});
