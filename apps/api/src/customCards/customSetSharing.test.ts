import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomReportsResponse, ReportedCustomSet } from "@aegis/shared/customCards/CustomModerationContracts";
import type { ListedCustomSetsResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomBuildStore } from "#api/customCards/CustomBuildStore";
import {
  startCustomCardsServer,
  type CustomCardsServer,
  type CustomCardsUser,
} from "#api/customCards/startCustomCardsServer.fixture";

let server: CustomCardsServer;
let author: CustomCardsUser;
let player: CustomCardsUser;
let staff: CustomCardsUser;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  server = await startCustomCardsServer();
  author = await server.createUser("Author");
  player = await server.createUser("Player");
  staff = await server.createUser("Staff", { isAdmin: true });
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await server.close();
});

async function search(query = ""): Promise<string[]> {
  const { sets } = await server.read<ListedCustomSetsResponse>({
    method: "GET",
    path: `/community/custom-sets${query}`,
  });
  return sets.map(({ name }) => name);
}

async function listReports(): Promise<ReportedCustomSet[]> {
  const { sets } = await server.read<CustomReportsResponse>({
    method: "GET",
    path: "/account/admin/custom-sets/reports",
    user: staff,
  });
  return sets;
}

function getExpected({ moderationState, reports }: ReportedCustomSet) {
  return { moderationState, latestReportAt: reports[0]!.createdAt };
}

describe("custom set library", () => {
  it("adds, refreshes, lists and removes other people's sets", async () => {
    const setId = await server.createPublishedSet({ user: author });
    const entry = `/account/custom-sets/library/${setId}`;
    const library = { method: "GET", path: "/account/custom-sets/library", user: player };
    expect(await server.getFailure({ method: "PUT", path: entry, user: author })).toEqual({
      status: 403,
      error: "own_set",
    });
    await server.read({ method: "PUT", path: entry, user: player });
    await server.addCard({ user: author, setId, cardNumber: 2 });
    await server.publish({ user: author, setId });
    expect(await server.read(library)).toMatchObject({
      sets: [{ set: { setId, latestBuild: { version: 2 } }, addedBuild: { version: 1 } }],
    });
    await server.read({ method: "PUT", path: entry, user: player });
    expect(await server.read(library)).toMatchObject({ sets: [{ addedBuild: { version: 2 } }] });
    expect(await server.read({ method: "GET", path: `/community/custom-sets/${setId}`, user: player })).toMatchObject({
      libraryBuild: 2,
    });
    expect((await server.call({ method: "DELETE", path: entry, user: player })).status).toBe(204);
    expect(await server.read(library)).toEqual({ sets: [] });
  });

  it("limits the library", async () => {
    const setId = await server.createPublishedSet({ user: author });
    const added = Array.from({ length: 100 }, (_, index) => `S${index}`);
    await server.accounts.pool.query(
      `INSERT INTO custom_sets
         (id, account_id, set_code, name, description, visibility, published_build, created_at, updated_at)
       VALUES ${added.map((id) => `('${id}','${author.id}','AA','A','','unlisted',1,1,1)`).join(",")}`,
    );
    await server.accounts.pool.query(
      `INSERT INTO custom_set_library (account_id, set_id, build, added_at)
       VALUES ${added.map((id) => `('${player.id}','${id}',1,1)`).join(",")}`,
    );
    expect(
      await server.getFailure({ method: "PUT", path: `/account/custom-sets/library/${setId}`, user: player }),
    ).toEqual({ status: 409, error: "limit_reached" });
  });
});

describe("custom decks", () => {
  it("saves, replaces, lists and deletes decks", async () => {
    const setId = await server.createPublishedSet({ user: author });
    const body = { setId, name: "Tide rush", mainDeck: ["#001", "BT1-010"], eggDeck: ["BT1-001"] };
    const path = "/account/custom-decks/deck-1";
    await server.read({ method: "PUT", path, user: player, body: { ...body, name: "Old" } });
    const deck = await server.read({ method: "PUT", path, user: player, body });
    expect(deck).toMatchObject({ deckId: "deck-1", ...body });
    const list = { method: "GET", path: "/account/custom-decks" };
    expect(await server.read({ ...list, user: player })).toEqual({ decks: [deck] });
    expect(await server.read({ ...list, user: author })).toEqual({ decks: [] });
    for (const [change, status, error] of [
      [{ mainDeck: ["#000"] }, 400, "invalid_request"],
      [{ mainDeck: ["ZZ9-999"] }, 400, "invalid_request"],
      [{ mainDeck: Array(101).fill("#001") }, 400, "invalid_request"],
      [{ name: "fuck" }, 422, "name_not_allowed"],
      [{ setId: "ZZZZZZZZ" }, 404, "set_not_found"],
    ] as const) {
      expect(await server.getFailure({ method: "PUT", path, user: player, body: { ...body, ...change } })).toEqual({
        status,
        error,
      });
    }
    expect((await server.call({ method: "DELETE", path, user: player })).status).toBe(204);
    expect(await server.getFailure({ method: "DELETE", path, user: player })).toEqual({
      status: 404,
      error: "deck_not_found",
    });
  });

  it("limits the decks of an account", async () => {
    const setId = await server.createPublishedSet({ user: author });
    await server.accounts.pool.query(
      `INSERT INTO custom_decks (account_id, deck_id, set_id, name, main_deck, egg_deck, updated_at)
       VALUES ${Array.from({ length: 100 }, (_, index) => `('${player.id}','d${index}','${setId}','D','[]','[]',1)`).join(",")}`,
    );
    const body = { setId, name: "One more", mainDeck: [], eggDeck: [] };
    expect(await server.getFailure({ method: "PUT", path: "/account/custom-decks/new", user: player, body })).toEqual({
      status: 409,
      error: "limit_reached",
    });
    expect((await server.call({ method: "PUT", path: "/account/custom-decks/d1", user: player, body })).status).toBe(
      200,
    );
  });
});

describe("custom set listing", () => {
  it("lists a set after staff approve it and removes it when withdrawn", async () => {
    const { setId } = await server.createSet({ user: author });
    const listing = `/account/custom-sets/${setId}/listing`;
    const decision = `/account/admin/custom-sets/${setId}/listing`;
    const requests = { method: "GET", path: "/account/admin/custom-sets/listings", user: staff };
    expect(await server.getFailure({ method: "PUT", path: listing, user: author })).toEqual({
      status: 409,
      error: "not_published",
    });
    await server.addCard({ user: author, setId });
    await server.publish({ user: author, setId });
    expect(await server.read({ method: "PUT", path: listing, user: author })).toEqual({
      status: "pending",
      note: null,
    });
    expect(await server.read(requests)).toMatchObject({ requests: [{ set: { setId } }] });
    expect(
      (
        await server.call({
          method: "POST",
          path: decision,
          user: staff,
          body: { decision: "reject", expectedBuild: 1, note: "Add a cover." },
        })
      ).status,
    ).toBe(204);
    expect(await server.read({ method: "GET", path: `/account/custom-sets/${setId}`, user: author })).toMatchObject({
      visibility: "unlisted",
      listing: { status: "rejected", note: "Add a cover." },
    });
    expect(await search()).toEqual([]);
    await server.read({ method: "PUT", path: listing, user: author });
    const approve = { method: "POST", path: decision, body: { decision: "approve", expectedBuild: 1 } };
    expect((await server.call({ ...approve, user: author })).status).toBe(403);
    expect((await server.call({ ...approve, user: staff })).status).toBe(204);
    expect(await server.read(requests)).toEqual({ requests: [] });
    expect(await search()).toEqual(["Tidebreakers"]);
    expect(await server.read({ method: "DELETE", path: listing, user: author })).toEqual({
      status: "none",
      note: null,
    });
    expect(await search()).toEqual([]);
  });

  it("refuses a decision about a version that is no longer the published one", async () => {
    const setId = await server.createPublishedSet({ user: author });
    await server.read({ method: "PUT", path: `/account/custom-sets/${setId}/listing`, user: author });
    await server.addCard({ user: author, setId, cardNumber: 2 });
    const { build } = await server.publish({ user: author, setId });
    const decide = (expectedBuild?: number) => ({
      method: "POST",
      path: `/account/admin/custom-sets/${setId}/listing`,
      user: staff,
      body: { decision: "approve", expectedBuild },
    });
    expect(await server.getFailure(decide(1))).toEqual({ status: 409, error: "reports_changed" });
    expect(await server.getFailure(decide())).toEqual({ status: 400, error: "invalid_request" });
    expect(await search()).toEqual([]);
    expect((await server.call(decide(build))).status).toBe(204);
    expect(await search()).toEqual(["Tidebreakers"]);
    expect(await server.getFailure(decide(build))).toEqual({ status: 404, error: "set_not_found" });
  });

  it("searches listed sets and sorts them by newest and most recently played", async () => {
    const now = vi.spyOn(Date, "now");
    const start = Date.now();
    const ids: string[] = [];
    for (const [index, name] of ["Alpha", "Beta", "Gamma"].entries()) {
      now.mockReturnValue(start + index * 1000);
      ids.push(await server.createListedSet({ user: author, staff, name }));
    }
    now.mockRestore();
    expect(await search()).toEqual(["Gamma", "Beta", "Alpha"]);
    const builds = new CustomBuildStore(server.accounts);
    await builds.markPlayed({ setId: ids[0]!, playedAt: 2000 });
    await builds.markPlayed({ setId: ids[1]!, playedAt: 1000 });
    await builds.markPlayed({ setId: ids[0]!, playedAt: 500 });
    expect(await search("?sort=played")).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(await search("?search=BET")).toEqual(["Beta"]);
    expect(await search("?search=author")).toHaveLength(3);
    expect(await search("?page=2")).toEqual([]);
    for (const query of ["?sort=old", "?page=0", "?search=a&search=b"]) {
      expect((await server.call({ method: "GET", path: `/community/custom-sets${query}` })).status).toBe(400);
    }
  });
});

describe("custom set reports", () => {
  it("keeps one open report per reporter and target until staff dismiss them", async () => {
    const setId = await server.createPublishedSet({ user: author });
    const path = `/community/custom-sets/${setId}/reports`;
    const report = (body: unknown, user: CustomCardsUser | undefined = player) =>
      server.call({ method: "POST", path, user, body });
    expect((await report({ reason: "stolen", build: 1 })).status).toBe(204);
    expect((await report({ reason: "other", build: 1, details: "Newer" })).status).toBe(204);
    expect((await report({ reason: "hate", build: 1, cardNumber: 1 })).status).toBe(204);
    const sets = await listReports();
    expect(sets).toMatchObject([{ set: { setId }, moderationState: "ok" }]);
    expect(sets[0]!.reports).toHaveLength(2);
    expect(sets[0]!.reports).toContainEqual({
      reason: "other",
      details: "Newer",
      build: 1,
      cardNumber: null,
      reporterName: "Player",
      createdAt: expect.any(Number),
    });
    const dismiss = {
      method: "POST",
      path: `/account/admin/custom-sets/${setId}/reports/resolution`,
      body: { resolution: "dismiss", expected: getExpected(sets[0]!) },
    };
    expect((await server.call({ ...dismiss, user: player })).status).toBe(403);
    expect((await server.call({ ...dismiss, user: staff })).status).toBe(204);
    expect(await listReports()).toEqual([]);
    expect((await server.call({ method: "GET", path: `/community/custom-sets/${setId}` })).status).toBe(200);
  });

  it("refuses a decision on reports that another moderator already handled", async () => {
    const setId = await server.createListedSet({ user: author, staff });
    const report = { method: "POST", path: `/community/custom-sets/${setId}/reports`, user: player };
    await server.call({ ...report, body: { reason: "stolen", build: 1 } });
    const expected = getExpected((await listReports())[0]!);
    const resolve = { method: "POST", path: `/account/admin/custom-sets/${setId}/reports/resolution` };
    const block = { resolution: "block", note: "Stolen art.", expected };
    expect((await server.call({ ...resolve, user: staff, body: block })).status).toBe(204);
    const secondStaff = await server.createUser("Second staff", { isAdmin: true });
    for (const body of [
      { resolution: "dismiss", expected },
      { ...block, note: "Another note." },
      { resolution: "dismiss", expected: { ...expected, moderationState: "blocked" } },
      { resolution: "dismiss", expected: { ...expected, latestReportAt: null } },
    ]) {
      expect(await server.getFailure({ ...resolve, user: secondStaff, body })).toEqual({
        status: 409,
        error: "reports_changed",
      });
    }
    expect(await search()).toEqual([]);
    expect(await server.read({ method: "GET", path: `/account/custom-sets/${setId}`, user: author })).toMatchObject({
      moderation: { state: "blocked", note: "Stolen art." },
    });
  });

  it("refuses a decision when a newer report arrived, even within one millisecond", async () => {
    const setId = await server.createListedSet({ user: author, staff });
    const report = { method: "POST", path: `/community/custom-sets/${setId}/reports`, user: player };
    const resolve = {
      method: "POST",
      path: `/account/admin/custom-sets/${setId}/reports/resolution`,
      user: staff,
    };
    vi.spyOn(Date, "now").mockReturnValue(Date.now());
    await server.call({ ...report, body: { reason: "other", build: 1 } });
    const first = getExpected((await listReports())[0]!);
    await server.call({ ...report, body: { reason: "stolen", build: 1 } });
    for (const resolution of ["dismiss", "block"]) {
      expect(await server.getFailure({ ...resolve, body: { resolution, expected: first } })).toEqual({
        status: 409,
        error: "reports_changed",
      });
    }
    const [current] = await listReports();
    expect(current).toMatchObject({ moderationState: "ok", reports: [{ reason: "stolen" }] });
    const expected = getExpected(current!);
    expect((await server.call({ ...resolve, body: { resolution: "dismiss", expected } })).status).toBe(204);
    await server.call({ ...report, body: { reason: "hate", build: 1 } });
    expect(await server.getFailure({ ...resolve, body: { resolution: "dismiss", expected } })).toEqual({
      status: 409,
      error: "reports_changed",
    });
    expect(await listReports()).toMatchObject([{ reports: [{ reason: "hate" }] }]);
  });

  it("requires a decision to say which reports it is about", async () => {
    const setId = await server.createPublishedSet({ user: author });
    const resolve = { method: "POST", path: `/account/admin/custom-sets/${setId}/reports/resolution`, user: staff };
    for (const expected of [
      undefined,
      null,
      {},
      { moderationState: "ok" },
      { moderationState: "ok", latestReportAt: "1" },
      { moderationState: "constructor", latestReportAt: null },
    ]) {
      expect(await server.getFailure({ ...resolve, body: { resolution: "block", expected } })).toEqual({
        status: 400,
        error: "invalid_request",
      });
    }
  });

  it("refuses reports without an account, on own sets and on missing targets", async () => {
    const setId = await server.createPublishedSet({ user: author });
    const path = `/community/custom-sets/${setId}/reports`;
    const body = { reason: "other", build: 1 };
    expect((await server.call({ method: "POST", path, body })).status).toBe(401);
    for (const [user, change, status, error] of [
      [author, {}, 403, "own_set"],
      [player, { build: 9 }, 404, "build_not_found"],
      [player, { cardNumber: 9 }, 404, "card_not_found"],
      [player, { reason: "constructor" }, 400, "invalid_request"],
    ] as const) {
      expect(await server.getFailure({ method: "POST", path, user, body: { ...body, ...change } })).toEqual({
        status,
        error,
      });
    }
  });

  it("serves a blocked set only to its owner and staff", async () => {
    const setId = await server.createListedSet({ user: author, staff });
    await server.read({ method: "PUT", path: `/account/custom-sets/library/${setId}`, user: player });
    const build = `/community/custom-sets/${setId}/builds/1`;
    const { cards } = await server.read<{ cards: { definition: { custom: { faceImageHash: string } } }[] }>({
      method: "GET",
      path: build,
    });
    const image = `/community/custom-sets/images/${cards[0]!.definition.custom.faceImageHash}`;
    const block = {
      method: "POST",
      path: `/account/admin/custom-sets/${setId}/reports/resolution`,
      user: staff,
      body: {
        resolution: "block",
        note: "Stolen art.",
        expected: { moderationState: "ok", latestReportAt: null },
      },
    };
    expect((await server.call(block)).status).toBe(204);
    for (const path of [`/community/custom-sets/${setId}`, build, image]) {
      for (const user of [player, undefined]) {
        expect((await server.call({ method: "GET", path, user })).status).toBe(404);
      }
      for (const user of [author, staff]) {
        expect((await server.call({ method: "GET", path, user })).status).toBe(200);
      }
    }
    expect(await search()).toEqual([]);
    expect(await server.read({ method: "GET", path: "/account/custom-sets/library", user: player })).toEqual({
      sets: [],
    });
    expect(await server.read({ method: "GET", path: `/account/custom-sets/${setId}`, user: author })).toMatchObject({
      moderation: { state: "blocked", note: "Stolen art." },
      publishBlockers: [{ code: "set_blocked" }],
    });
    expect(
      await server.getFailure({ method: "PUT", path: `/account/custom-sets/${setId}/listing`, user: author }),
    ).toEqual({ status: 409, error: "set_blocked" });
    await server.call({
      ...block,
      body: { resolution: "dismiss", expected: { moderationState: "blocked", latestReportAt: null } },
    });
    expect(await search()).toEqual(["Tidebreakers"]);
  });
});
