import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ReplayCommentThread } from "@aegis/shared/replays/comments/ReplayCommentThread";
import { AccountStore } from "#api/accounts/AccountStore";
import { BlockStore } from "#api/blocks/BlockStore";
import { createMemoryPool } from "#api/db/memoryPool.fixture";
import { NotificationStore } from "#api/notifications/NotificationStore";
import { installReplayCommentRoutes } from "#api/replays/comments/installReplayCommentRoutes";
import { ReplayLibrary } from "#api/replays/ReplayLibrary";

type Player = { id: string; cookie: string };
type RecordParams = { owner: Player; seats: readonly [string | null, string | null] };

const FILE_ID = "1AbCdEfGhIjKlMnOp_-";
const unavailable = { available: false, replayId: null, comments: [] };

let accounts: AccountStore;
let library: ReplayLibrary;
let url: string;
let close: () => Promise<void>;
let matchId: string;

beforeEach(async () => {
  accounts = new AccountStore(createMemoryPool());
  library = new ReplayLibrary(accounts, { apiKey: "test-key" });
  matchId = randomUUID();
  const app = express();
  app.use(express.json());
  installReplayCommentRoutes({
    app,
    store: library.comments,
    session: (req) => accounts.session(req.headers.cookie?.split("=")[1]),
  });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => new Promise<void>((resolve) => server.close(() => resolve()));
});

afterEach(async () => {
  await close();
  await accounts.close();
});

async function signIn(name: string): Promise<Player> {
  const account = await accounts.accountForIdentity("discord", name, name);
  return { id: account.id, cookie: `aegis_session=${(await accounts.issueSession(account)).id}` };
}

async function recordReplay({ owner, seats }: RecordParams): Promise<string> {
  return library.record(
    owner.id,
    {
      kind: "ready",
      data: Buffer.from("gzip bytes").toString("base64"),
      viewerSeat: 0,
      summary: {
        id: matchId,
        players: ["Agumon", "Gabumon"],
        mode: "casual",
        startedAt: 1,
        finishedAt: 2,
        winnerSeat: 0,
        frameCount: 20,
      },
    },
    { playerAccountIds: seats },
  );
}

async function call(player: Player | undefined, method = "GET", body?: unknown, suffix = ""): Promise<Response> {
  return fetch(`${url}/replays/comments/${matchId}${suffix}`, {
    method,
    headers: { "Content-Type": "application/json", ...(player ? { Cookie: player.cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function readThread(player: Player): Promise<ReplayCommentThread> {
  return (await (await call(player)).json()) as ReplayCommentThread;
}

const comment = { frameIndex: 7, turn: 3, body: "Why not block here?" };

describe("comments shared by both players of a match", () => {
  it("lets only the two seated players read and write, and notifies the other one", async () => {
    const alice = await signIn("Alice");
    const bob = await signIn("Bob");
    const stranger = await signIn("Stranger");
    const replayId = await recordReplay({ owner: alice, seats: [alice.id, bob.id] });
    await library.attachDrive(alice.id, replayId, FILE_ID);
    await library.setVisibility(alice.id, replayId, "public");

    expect((await call(undefined)).status).toBe(401);
    expect((await call(stranger, "POST", comment)).status).toBe(403);
    expect((await call(alice, "POST", comment)).status).toBe(201);

    expect((await readThread(bob)).comments).toMatchObject([
      { ...comment, author: { id: alice.id, displayName: "Alice" }, canDelete: false },
    ]);
    expect(await readThread(stranger)).toEqual(unavailable);
    const inbox = new NotificationStore(accounts);
    expect((await inbox.list(bob.id)).items).toMatchObject([
      {
        kind: "replay_comment",
        payload: { matchId, frameIndex: 7, commenterId: alice.id, commenterName: "Alice", excerpt: comment.body },
      },
    ]);
    expect((await inbox.list(alice.id)).items).toEqual([]);
  });

  it("points a player to their own copy first, then to one shared with them, and to none otherwise", async () => {
    const alice = await signIn("Alice");
    const bob = await signIn("Bob");
    const aliceReplay = await recordReplay({ owner: alice, seats: [alice.id, bob.id] });
    await library.attachDrive(alice.id, aliceReplay, FILE_ID);
    expect(await readThread(bob)).toEqual({ available: true, replayId: null, comments: [] });

    await library.setVisibility(alice.id, aliceReplay, "public");
    expect((await readThread(bob)).replayId).toBe(aliceReplay);

    const bobReplay = await recordReplay({ owner: bob, seats: [alice.id, bob.id] });
    await library.attachDrive(bob.id, bobReplay, FILE_ID);
    expect((await readThread(bob)).replayId).toBe(bobReplay);
  });

  it("refuses bad moments, empty text and blocked words", async () => {
    const alice = await signIn("Alice");
    const bob = await signIn("Bob");
    await recordReplay({ owner: alice, seats: [alice.id, bob.id] });

    expect((await call(alice, "POST", { ...comment, frameIndex: -1 })).status).toBe(400);
    expect((await call(alice, "POST", { ...comment, body: "  " })).status).toBe(400);
    expect((await call(alice, "POST", { ...comment, body: "x".repeat(501) })).status).toBe(400);
    expect((await call(alice, "POST", { ...comment, body: "Muerte a la Royal Base" })).status).toBe(422);
    expect((await readThread(bob)).comments).toEqual([]);
  });

  it("stores a comment without control or text direction characters", async () => {
    const alice = await signIn("Alice");
    const bob = await signIn("Bob");
    await recordReplay({ owner: alice, seats: [alice.id, bob.id] });

    expect((await call(alice, "POST", { ...comment, body: "Why\u0000 not\u202E block?" })).status).toBe(201);
    expect((await call(alice, "POST", { ...comment, body: "\u0000\u202E" })).status).toBe(400);

    expect((await readThread(bob)).comments).toMatchObject([{ body: "Why not block?" }]);
  });

  it.each(["writer", "reader"] as const)("closes the thread for both players when the %s blocks", async (blocker) => {
    const alice = await signIn("Alice");
    const bob = await signIn("Bob");
    await recordReplay({ owner: alice, seats: [alice.id, bob.id] });
    await call(alice, "POST", comment);
    const [accountId, otherId] = blocker === "writer" ? [alice.id, bob.id] : [bob.id, alice.id];
    await new BlockStore(accounts).block({ accountId, otherId });

    expect((await call(alice, "POST", comment)).status).toBe(403);
    expect((await call(bob, "POST", comment)).status).toBe(403);
    expect(await readThread(alice)).toEqual(unavailable);
    expect(await readThread(bob)).toEqual(unavailable);
  });

  it("is absent when a seat had no account", async () => {
    const alice = await signIn("Alice");
    await recordReplay({ owner: alice, seats: [alice.id, null] });
    expect(await readThread(alice)).toEqual(unavailable);
    expect((await call(alice, "POST", comment)).status).toBe(403);
  });

  it("lets only the author delete a comment", async () => {
    const alice = await signIn("Alice");
    const bob = await signIn("Bob");
    await recordReplay({ owner: alice, seats: [alice.id, bob.id] });
    const thread = (await (await call(alice, "POST", comment)).json()) as ReplayCommentThread;
    const suffix = `/${thread.comments[0]!.id}`;

    expect((await call(bob, "DELETE", undefined, suffix)).status).toBe(404);
    expect((await call(alice, "DELETE", undefined, suffix)).status).toBe(200);
    expect((await readThread(bob)).comments).toEqual([]);
  });

  it("stops one player at the comment limit without hiding the other player's comments", async () => {
    const alice = await signIn("Alice");
    const bob = await signIn("Bob");
    await recordReplay({ owner: alice, seats: [alice.id, bob.id] });
    expect((await call(bob, "POST", { ...comment, body: "First" })).status).toBe(201);
    for (let index = 0; index < 100; index++) {
      const added = await library.comments.add({ viewerId: alice.id, matchId, ...comment, body: `Comment ${index}` });
      expect(added.kind).toBe("added");
    }

    const refused = await call(alice, "POST", comment);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "limit_reached" });
    const { comments } = await readThread(bob);
    expect(comments).toHaveLength(101);
    expect(comments[0]!.body).toBe("First");

    const own = comments.find((entry) => entry.author.id === alice.id)!;
    expect((await call(alice, "DELETE", undefined, `/${own.id}`)).status).toBe(200);
    expect((await call(alice, "POST", comment)).status).toBe(201);
    expect((await call(bob, "POST", comment)).status).toBe(201);
  });
});
