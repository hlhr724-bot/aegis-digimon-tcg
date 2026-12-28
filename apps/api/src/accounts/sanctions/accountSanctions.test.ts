import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AccountSanction } from "@aegis/shared/moderation/AccountSanction";
import { AccountStore } from "#api/accounts/AccountStore";
import { installAccountRoutes } from "#api/accounts/routes";
import { AccountSanctionStore } from "#api/accounts/sanctions/AccountSanctionStore";
import { createMemoryPool } from "#api/db/memoryPool.fixture";

type CallParams = { method?: string; cookie?: string; body?: unknown };
type SanctionResponse = { sanctions: AccountSanction[]; error: string };
type Player = { id: string; cookie: string };

const DAY_MS = 24 * 60 * 60 * 1000;

let accounts: AccountStore;
let server: Server;
let url: string;
let admin: Player;
let player: Player;

async function signIn(email: string): Promise<Player> {
  const account = await accounts.accountForIdentity("email", email, email.split("@")[0]!);
  return { id: account.id, cookie: `aegis_session=${(await accounts.issueSession(account)).id}` };
}

async function call(path: string, { method = "GET", cookie, body }: CallParams = {}) {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as SanctionResponse };
}

function impose(kind: string, body: object, target = player.id) {
  return call(`/account/admin/sanctions/${target}/${kind}`, { method: "PUT", cookie: admin.cookie, body });
}

function lift(kind: string) {
  return call(`/account/admin/sanctions/${player.id}/${kind}`, { method: "DELETE", cookie: admin.cookie });
}

async function signInByLink(email: string): Promise<Response> {
  const { token } = await accounts.createMagicLink(email);
  return fetch(`${url}/auth/magic-link/consume`, {
    method: "POST",
    body: new URLSearchParams({ token }),
    redirect: "manual",
  });
}

beforeEach(async () => {
  accounts = new AccountStore(createMemoryPool());
  const app = express();
  app.use(express.json());
  installAccountRoutes(app, accounts);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  admin = await signIn("admin@test.invalid");
  await accounts.pool.query("UPDATE accounts SET roles='{admin}' WHERE id=$1", [admin.id]);
  player = await signIn("player@test.invalid");
});

afterEach(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await accounts.close();
});

describe("sanction administration", () => {
  it("is closed to guests and players", async () => {
    const path = `/account/admin/sanctions/${player.id}`;
    for (const [cookie, status] of [
      [undefined, 401],
      [player.cookie, 403],
    ] as const) {
      expect((await call(path, { cookie })).status).toBe(status);
      expect((await call(`${path}/mute`, { method: "PUT", cookie, body: {} })).status).toBe(status);
      expect((await call(`${path}/mute`, { method: "DELETE", cookie })).status).toBe(status);
    }
  });

  it.each([
    ["constructor", { duration: "day", reason: "Insults" }],
    ["mute", { duration: "constructor", reason: "Insults" }],
    ["mute", { duration: "day", reason: "   " }],
    ["mute", { duration: "day", reason: "x".repeat(301) }],
    ["mute", { duration: "day" }],
  ])("refuses a malformed %s sanction: %j", async (kind, body) => {
    expect(await impose(kind, body)).toEqual({ status: 400, body: { error: "invalid_sanction" } });
  });

  it("refuses unknown accounts and admins", async () => {
    const body = { duration: "day", reason: "Insults" };
    expect((await impose("mute", body, "10000000-0000-4000-8000-000000000001")).status).toBe(404);
    expect(await impose("suspension", body, admin.id)).toEqual({
      status: 409,
      body: { error: "cannot_sanction_admin" },
    });
  });

  it("replaces an active sanction of the same kind and keeps the history", async () => {
    await impose("mute", { duration: "day", reason: "First" });
    const replaced = await impose("mute", { duration: "permanent", reason: " Second " });
    expect(replaced.body.sanctions).toEqual([
      { kind: "mute", reason: "Second", createdAt: expect.any(Number), expiresAt: null },
    ]);
    const { rows } = await accounts.pool.query("SELECT reason, lifted_by FROM account_sanctions ORDER BY id");
    expect(rows).toEqual([
      { reason: "First", lifted_by: admin.id },
      { reason: "Second", lifted_by: null },
    ]);
    expect((await lift("mute")).body.sanctions).toEqual([]);
  });
});

describe("suspended accounts", () => {
  it("lose their session, room tickets and sign-in until the suspension is lifted", async () => {
    const ticket = await accounts.createRoomTicket(player.id);
    const sessionId = player.cookie.split("=")[1];
    await impose("suspension", { duration: "week", reason: "Threats <b>" });

    expect(await accounts.session(sessionId)).toBeUndefined();
    expect(await accounts.consumeRoomTicket(ticket)).toBeUndefined();
    const refused = await signInByLink("player@test.invalid");
    expect(refused.status).toBe(403);
    expect(refused.headers.get("set-cookie")).toBeNull();
    const page = await refused.text();
    expect(page).toContain("Threats &lt;b&gt;");
    expect(page).toContain("It ends on");

    await lift("suspension");
    expect((await accounts.session(sessionId))?.account.id).toBe(player.id);
    expect((await signInByLink("player@test.invalid")).status).toBe(303);
  });

  it("return on their own when the suspension ends", async () => {
    await new AccountSanctionStore(accounts).impose({
      accountId: player.id,
      kind: "suspension",
      actorId: admin.id,
      reason: "Insults",
      days: 1,
      now: Date.now() - DAY_MS - 1,
    });
    expect((await accounts.session(player.cookie.split("=")[1]))?.account.id).toBe(player.id);
  });
});

describe("muted accounts", () => {
  const writes = [
    ["POST", "/community/decks/10000000-0000-4000-8000-000000000001/comments"],
    ["POST", "/replays/comments/10000000-0000-4000-8000-000000000001"],
    ["POST", "/feedback/bugs/1/comments"],
    ["POST", "/feedback/ideas/1/comments"],
    ["POST", "/account/feedback/bugs/1/comments"],
    ["PUT", "/feedback/bugs/1/vote"],
    ["PUT", "/account/feedback/bugs/1/vote"],
  ] as const;

  it.each(writes)("cannot write through %s %s", async (method, path) => {
    const body = { body: "hello", verdict: "yes", reason: "a long enough reason", frameIndex: 1, turn: 1 };
    const allowed = await call(path, { method, cookie: player.cookie, body });
    expect(allowed.body.error).not.toBe("account_silenced");
    expect(allowed.status).not.toBe(401);
    await impose("mute", { duration: "day", reason: "Insults" });
    expect(await call(path, { method, cookie: player.cookie, body })).toEqual({
      status: 403,
      body: { error: "account_silenced" },
    });
  });

  it("keep their session", async () => {
    await impose("mute", { duration: "day", reason: "Insults" });
    expect((await accounts.session(player.cookie.split("=")[1]))?.account.id).toBe(player.id);
  });
});
