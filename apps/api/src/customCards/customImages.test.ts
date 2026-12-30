import { get } from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AvatarModeration } from "#api/accounts/avatarClassifier";
import { createCardBody } from "#api/customCards/createCardBody.fixture";
import { createFaceImage } from "#api/customCards/createFaceImage.fixture";
import {
  startCustomCardsServer,
  type CustomCardsServer,
  type CustomCardsUser,
} from "#api/customCards/startCustomCardsServer.fixture";

const moderation = vi.hoisted(() => ({ verdict: "unscreened" as AvatarModeration }));
vi.mock("#api/accounts/moderateAvatarImage", () => ({
  moderateAvatarImage: vi.fn<() => Promise<AvatarModeration>>(async () => moderation.verdict),
}));

let server: CustomCardsServer;
let author: CustomCardsUser;
let other: CustomCardsUser;
let setId: string;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  moderation.verdict = "unscreened";
  server = await startCustomCardsServer();
  author = await server.createUser("Author");
  other = await server.createUser("Other");
  ({ setId } = await server.createSet({ user: author }));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await server.close();
});

async function upload(bytes: Buffer, { user = author, type = "image/jpeg", target = setId } = {}) {
  const response = await server.upload({ user, setId: target, bytes, type });
  return { status: response.status, body: (await response.json()) as { hash?: string; error?: string } };
}

describe("custom card images", () => {
  it("stores the same image once and names it by its hash", async () => {
    const first = await upload(createFaceImage());
    expect(first).toEqual({ status: 200, body: { hash: expect.stringMatching(/^[0-9a-f]{64}$/) } });
    expect(await upload(createFaceImage())).toEqual(first);
    const { setId: target } = await server.createSet({ user: other });
    expect(await upload(createFaceImage(), { user: other, target })).toEqual(first);
    const { rows } = await server.accounts.pool.query("SELECT hash FROM custom_images");
    expect(rows).toHaveLength(1);
    const uploads = await server.accounts.pool.query("SELECT account_id FROM custom_image_uploads");
    expect(uploads.rows).toHaveLength(2);
  });

  it("refuses the wrong type, size and dimensions", async () => {
    const invalid = { status: 400, body: { error: "invalid_image" } };
    expect(await upload(Buffer.from("<svg/>"), { type: "image/svg+xml" })).toEqual(invalid);
    expect(await upload(Buffer.from("<svg/>"))).toEqual(invalid);
    expect(await upload(createFaceImage({ seed: 0, width: 1025 }))).toEqual(invalid);
    expect(await upload(createFaceImage({ seed: 0, padding: 151 * 1024 }))).toEqual({
      status: 413,
      body: { error: "image_too_large" },
    });
    expect(await upload(createFaceImage(), { user: other })).toEqual({
      status: 404,
      body: { error: "set_not_found" },
    });
  });

  it("stores nothing that moderation refuses or cannot check", async () => {
    moderation.verdict = "nsfw";
    expect(await upload(createFaceImage())).toEqual({ status: 422, body: { error: "nsfw_image" } });
    moderation.verdict = "unavailable";
    expect(await upload(createFaceImage())).toEqual({ status: 503, body: { error: "moderation_unavailable" } });
    expect((await server.accounts.pool.query("SELECT hash FROM custom_images")).rows).toEqual([]);
  });

  it("refuses an upload that passes the account total", async () => {
    await upload(createFaceImage({ seed: 1 }));
    await server.accounts.pool.query("UPDATE custom_images SET byte_size=$1", [150 * 1024 * 1024]);
    expect(await upload(createFaceImage({ seed: 2 }))).toEqual({ status: 409, body: { error: "limit_reached" } });
    expect((await upload(createFaceImage({ seed: 1 }))).status).toBe(200);
  });

  it("removes unused old images when an upload passes the account total", async () => {
    const unused = (await upload(createFaceImage({ seed: 100 }))).body.hash!;
    const shared = (await upload(createFaceImage({ seed: 101 }))).body.hash!;
    const cover = (await upload(createFaceImage({ seed: 102 }))).body.hash!;
    const { setId: target } = await server.createSet({ user: other });
    await upload(createFaceImage({ seed: 101 }), { user: other, target });
    await server.read({
      method: "PATCH",
      path: `/account/custom-sets/${setId}`,
      user: author,
      body: { coverImageHash: cover },
    });
    const { faceImageHash: published } = await server.addCard({ user: author, setId });
    await server.publish({ user: author, setId });
    const card = await server.addCard({ user: author, setId, cardNumber: 2 });
    const path = `/account/custom-sets/${setId}/cards/1`;
    const body = createCardBody({ faceImageHash: card.faceImageHash });
    expect((await server.call({ method: "PUT", path, user: author, body })).status).toBe(200);
    const { setId: deletedId } = await server.createSet({ user: author });
    const { faceImageHash: deleted } = await server.addCard({ user: author, setId: deletedId, cardNumber: 3 });
    await server.call({ method: "DELETE", path: `/account/custom-sets/${deletedId}`, user: author });
    await server.accounts.pool.query("UPDATE custom_image_uploads SET created_at=0");
    const recent = (await upload(createFaceImage({ seed: 103 }))).body.hash!;
    await server.accounts.pool.query("UPDATE custom_images SET byte_size=$1", [25 * 1024 * 1024]);
    const added = (await upload(createFaceImage({ seed: 104 }))).body.hash!;
    const { rows: uploads } = await server.accounts.pool.query<{ hash: string }>(
      "SELECT hash FROM custom_image_uploads WHERE account_id=$1",
      [author.id],
    );
    const kept = [cover, published, card.faceImageHash, recent, added];
    expect(uploads.map(({ hash }) => hash).sort()).toEqual(kept.sort());
    const { rows: images } = await server.accounts.pool.query<{ hash: string }>("SELECT hash FROM custom_images");
    expect(images.map(({ hash }) => hash).sort()).toEqual([...kept, shared].sort());
    expect(images.map(({ hash }) => hash)).not.toContain(unused);
    expect(images.map(({ hash }) => hash)).not.toContain(deleted);
  });

  it("accepts on a card only the author's own images, with a face of the printed size", async () => {
    const { setId: target } = await server.createSet({ user: other });
    const foreign = (await upload(createFaceImage({ seed: 1 }), { user: other, target })).body.hash!;
    const small = (await upload(createFaceImage({ seed: 2, width: 100 }))).body.hash!;
    const path = `/account/custom-sets/${setId}/cards/1`;
    for (const [change, status, error] of [
      [{ faceImageHash: foreign }, 404, "image_not_found"],
      [{ artImageHash: foreign }, 404, "image_not_found"],
      [{ faceImageHash: "f".repeat(64) }, 404, "image_not_found"],
      [{ faceImageHash: small }, 400, "invalid_image"],
      [{ faceImageHash: "nope" }, 400, "invalid_request"],
    ] as const) {
      expect(await server.getFailure({ method: "PUT", path, user: author, body: createCardBody(change) })).toEqual({
        status,
        error,
      });
    }
    expect(
      await server.getFailure({
        method: "PATCH",
        path: `/account/custom-sets/${setId}`,
        user: author,
        body: { coverImageHash: foreign },
      }),
    ).toEqual({ status: 404, error: "image_not_found" });
    const art = createCardBody({ artMode: "full", artImageHash: small });
    expect((await server.call({ method: "PUT", path, user: author, body: art })).status).toBe(200);
  });

  it("serves an unpublished image only to its uploader", async () => {
    const { hash } = (await upload(createFaceImage())).body;
    const path = `/community/custom-sets/images/${hash}`;
    expect((await server.call({ method: "GET", path })).status).toBe(404);
    expect((await server.call({ method: "GET", path, user: other })).status).toBe(404);
    const own = await server.call({ method: "GET", path, user: author });
    expect(own.status).toBe(200);
    expect(own.headers.get("cache-control")).toBe("private, no-cache, must-revalidate");
    expect(Buffer.from(await own.arrayBuffer())).toEqual(createFaceImage());
  });

  it("does not send an unchanged image again, but still checks who may see it", async () => {
    const { hash } = (await upload(createFaceImage())).body;
    const readAgain = ({ cookie }: CustomCardsUser) =>
      new Promise<{ status?: number; size: number }>((resolve, reject) => {
        const headers = { Cookie: cookie, "If-None-Match": `"${hash}"` };
        get(`${server.url}/community/custom-sets/images/${hash}`, { headers }, (response) => {
          let size = 0;
          response.on("data", (chunk: Buffer) => (size += chunk.length));
          response.on("end", () => resolve({ status: response.statusCode, size }));
        }).on("error", reject);
      });
    expect(await readAgain(author)).toEqual({ status: 304, size: 0 });
    expect((await readAgain(other)).status).toBe(404);
  });

  it("serves the cover of a published set to everyone", async () => {
    await server.addCard({ user: author, setId });
    await server.publish({ user: author, setId });
    const { hash } = (await upload(createFaceImage({ seed: 9 }))).body;
    const path = `/community/custom-sets/images/${hash}`;
    await server.read({
      method: "PATCH",
      path: `/account/custom-sets/${setId}`,
      user: author,
      body: { coverImageHash: hash },
    });
    expect((await server.call({ method: "GET", path })).status).toBe(200);
  });

  it("uses only a card face of the set as its icon and keeps it public after the card changes", async () => {
    const { faceImageHash: icon } = await server.addCard({ user: author, setId });
    await server.publish({ user: author, setId });
    const { hash: loose } = (await upload(createFaceImage({ seed: 9 }))).body;
    const patch = { method: "PATCH", path: `/account/custom-sets/${setId}`, user: author };
    expect(await server.getFailure({ ...patch, body: { iconImageHash: loose } })).toEqual({
      status: 404,
      error: "image_not_found",
    });
    expect(await server.read({ ...patch, body: { iconImageHash: icon } })).toMatchObject({ iconImageHash: icon });
    expect(await server.read({ ...patch, body: { description: "New text" } })).toMatchObject({ iconImageHash: icon });
    const page = `/community/custom-sets/${setId}`;
    expect(await server.read({ method: "GET", path: page })).toMatchObject({ iconImageHash: icon });
    expect(await server.read({ method: "GET", path: `${page}/builds/1` })).toMatchObject({ iconImageHash: icon });

    const { hash: next } = (await upload(createFaceImage({ seed: 10 }))).body;
    const body = createCardBody({ faceImageHash: next });
    await server.read({ method: "PUT", path: `/account/custom-sets/${setId}/cards/1`, user: author, body });
    await server.accounts.pool.query("DELETE FROM custom_published_images");
    await server.accounts.pool.query("UPDATE custom_image_uploads SET created_at=0");
    await server.accounts.pool.query("UPDATE custom_images SET byte_size=$1", [50 * 1024 * 1024]);
    expect((await upload(createFaceImage({ seed: 11 }))).status).toBe(200);
    expect((await server.call({ method: "GET", path: `/community/custom-sets/images/${icon}` })).status).toBe(200);
    expect((await server.call({ method: "GET", path: `/community/custom-sets/images/${loose}` })).status).toBe(404);

    expect(await server.read({ ...patch, body: { iconImageHash: null } })).toMatchObject({ iconImageHash: null });
  });
});
