import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startCustomCardsServer, type CustomCardsServer } from "#api/customCards/customCardsServer.fixture";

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

  it("opens every player route to admins and testers only while the audience is testers", async () => {
    const staff = await server.createUser("Staff", { isAdmin: true });
    const tester = await server.createUser("Tester");
    const player = await server.createUser("Player");
    const setId = await server.createPublishedSet({ user: staff });
    await server.read({
      method: "PUT",
      path: `/account/admin/roles/${tester.id}`,
      user: staff,
      body: { roles: ["custom_cards_tester"] },
    });
    const page = `/community/custom-sets/${setId}`;
    const build = await server.read<{ cards: { definition: { custom: { faceImageHash: string } } }[] }>({
      method: "GET",
      path: `${page}/builds/1`,
    });
    const image = `/community/custom-sets/images/${build.cards[0]!.definition.custom.faceImageHash}`;
    const configuration = "/community/custom-sets/configuration";
    const paths = [page, image, "/account/custom-sets"];
    vi.stubEnv("AEGIS_CUSTOM_CARDS", "testers");
    for (const user of [player, undefined]) {
      for (const path of paths) {
        expect(await server.getFailure({ method: "GET", path, user })).toEqual({ status: 404, error: "not_available" });
      }
      expect(await server.read({ method: "GET", path: configuration, user })).toMatchObject({
        audience: "testers",
        canUse: false,
      });
    }
    for (const user of [staff, tester]) {
      for (const path of paths) {
        expect((await server.call({ method: "GET", path, user })).status).toBe(200);
      }
      expect(await server.read({ method: "GET", path: configuration, user })).toMatchObject({ canUse: true });
    }
    const testerImage = await server.call({ method: "GET", path: image, user: tester });
    expect(testerImage.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(
      await server.getFailure({ method: "GET", path: "/account/admin/custom-sets/reports", user: tester }),
    ).toEqual({ status: 403, error: "admin_required" });
    vi.stubEnv("AEGIS_CUSTOM_CARDS", "staff");
    expect((await server.call({ method: "GET", path: page, user: tester })).status).toBe(404);
  });

  it("lets signed-out guests read published sets while the audience is everyone", async () => {
    const author = await server.createUser("Author");
    const setId = await server.createPublishedSet({ user: author });
    expect(await server.read({ method: "GET", path: "/community/custom-sets/configuration" })).toMatchObject({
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
    expect(image.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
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
