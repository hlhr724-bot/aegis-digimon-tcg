import { fork } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { expect } from "@playwright/test";

export type MemoryAccount = { id: string; name: string; sessionId: string };
export type MemoryApi = Awaited<ReturnType<typeof startMemoryApi>>;
type AccountParams = { name: string; isAdmin?: boolean };
type RequestParams = { account?: MemoryAccount; method?: string; path: string; body?: unknown; image?: Buffer };
type AccountReply = { requestId: number; created?: MemoryAccount; error?: string };

const API_ENTRY = fileURLToPath(new URL("./runMemoryApi.mjs", import.meta.url));
const API_PORT = process.env.AEGIS_E2E_EDGE_PORT ?? "2569";
const WEB_PORT = process.env.AEGIS_E2E_WEB_PORT ?? "4175";

export async function startMemoryApi() {
  const url = `http://127.0.0.1:${API_PORT}`;
  const output: string[] = [];
  const server = fork(API_ENTRY, {
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: "test",
      NODE_OPTIONS: "--max-old-space-size=2048",
      PORT: API_PORT,
      AEGIS_CUSTOM_CARDS: "everyone",
      AEGIS_TRUSTED_PROXY_HOPS: "0",
      AEGIS_WEB_URL: `http://127.0.0.1:${WEB_PORT}`,
    },
    silent: true,
  });
  server.stdout?.on("data", (chunk) => output.push(String(chunk)));
  server.stderr?.on("data", (chunk) => output.push(String(chunk)));
  let lastRequestId = 0;

  await expect
    .poll(
      async () => {
        expect(server.exitCode, output.join("").slice(-4000)).toBeNull();
        return (await fetch(`${url}/community/custom-sets/configuration`).catch(() => undefined))?.ok ?? false;
      },
      { timeout: 60_000 },
    )
    .toBe(true);

  async function createAccount({ name, isAdmin = false }: AccountParams): Promise<MemoryAccount> {
    const requestId = ++lastRequestId;
    return new Promise((resolve, reject) => {
      function readReply(reply: AccountReply) {
        if (reply.requestId !== requestId) {
          return;
        }
        server.off("message", readReply);
        if (reply.created) {
          resolve(reply.created);
        } else {
          reject(new Error(reply.error));
        }
      }
      server.on("message", readReply);
      server.send({ requestId, account: { name, isAdmin } });
    });
  }

  async function request<Body>({ account, method = "GET", path, body, image }: RequestParams): Promise<Body> {
    const response = await fetch(`${url}${path}`, {
      method,
      headers: {
        ...(account && { Cookie: `aegis_session=${account.sessionId}` }),
        ...(image && { "Content-Type": "image/jpeg" }),
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: image ? new Uint8Array(image) : body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
    }
    return (response.status === 204 ? undefined : await response.json()) as Body;
  }

  async function close(): Promise<void> {
    if (server.exitCode !== null) {
      return;
    }
    const exited = once(server, "exit");
    server.disconnect();
    await exited;
  }

  return { url, createAccount, request, readOutput: () => output.join(""), close };
}
