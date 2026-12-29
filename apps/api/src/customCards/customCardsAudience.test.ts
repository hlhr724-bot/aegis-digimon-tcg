import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startCustomCardsServer, type CustomCardsServer } from "#api/customCards/startCustomCardsServer.fixture";

let server: CustomCardsServer;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  server = await startCustomCardsServer();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await server.close();
});

describe("custom cards audience", () => {
  it("answers only the configuration while the feature is off", async () => {
    const staff = await server.createUser("Staff", { isAdmin: true });
    for (const value of ["off", "", "unknown"]) {
      vi.stubEnv("AEGIS_CUSTOM_CARDS", value);
      expect(
        await server.read({ method: "GET", path: "/community/custom-sets/configuration", user: staff }),
      ).toMatchObject({ audience: "off", canUse: false, limits: { setsPerAccount: 3 } });
      for (const path of [
        "/community/custom-sets",
        "/community/custom-sets/queue",
        "/account/custom-sets",
        "/account/custom-decks",
        "/account/admin/custom-sets/reports",
      ]) {
        expect(await server.getFailure({ method: "GET", path, user: staff })).toEqual({
          status: 404,
          error: "not_available",
        });
      }
    }
  });

  it("opens every route to admins only while the audience is staff", async () => {
    const staff = await server.createUser("Staff", { isAdmin: true });
    const player = await server.createUser("Player");
    const setId = await server.createPublishedSet({ user: staff });
    vi.stubEnv("AEGIS_CUSTOM_CARDS", "staff");
    const page = `/community/custom-sets/${setId}`;
    for (const user of [player, undefined]) {
      expect((await server.call({ method: "GET", path: page, user })).status).toBe(404);
      expect((await server.call({ method: "GET", path: "/account/custom-sets", user })).status).toBe(404);
      expect(await server.read({ method: "GET", path: "/community/custom-sets/configuration", user })).toMatchObject({
        audience: "staff",
        canUse: false,
      });
    }
    expect((await server.call({ method: "GET", path: page, user: staff })).status).toBe(200);
    expect((await server.call({ method: "GET", path: "/account/custom-sets", user: staff })).status).toBe(200);
  });

  it.each([undefined, "everyone"])("opens published sets to guests with audience %s", async (audience) => {
    vi.stubEnv("AEGIS_CUSTOM_CARDS", audience);
    const author = await server.createUser("Author");
    const setId = await server.createPublishedSet({ user: author });
    expect(await server.read({ method: "GET", path: "/community/custom-sets/configuration" })).toMatchObject({
      audience: "everyone",
      canUse: true,
    });
    expect(await server.read({ method: "GET", path: `/community/custom-sets/${setId}` })).toMatchObject({
      setId,
      isOwner: false,
      libraryBuild: null,
    });
    const build = await server.read<{ cards: { definition: { custom: { faceImageHash: string } } }[] }>({
      method: "GET",
      path: `/community/custom-sets/${setId}/builds/1`,
    });
    const image = await server.call({
      method: "GET",
      path: `/community/custom-sets/images/${build.cards[0]!.definition.custom.faceImageHash}`,
    });
    expect(image.status).toBe(200);
    expect(image.headers.get("cache-control")).toBe("public, no-cache, must-revalidate");
    expect(image.headers.get("x-content-type-options")).toBe("nosniff");
    expect(image.headers.get("content-security-policy")).toContain("sandbox");
    expect(image.headers.get("content-type")).toBe("image/jpeg");
    expect(await server.read({ method: "GET", path: "/community/custom-sets/queue" })).toEqual({
      anyWaitingCount: 0,
      sets: [],
    });
    expect(await server.getFailure({ method: "GET", path: "/account/custom-sets" })).toEqual({
      status: 401,
      error: "authentication_required",
    });
    expect(
      await server.getFailure({ method: "GET", path: "/account/admin/custom-sets/reports", user: author }),
    ).toEqual({ status: 403, error: "admin_required" });
  });
});
