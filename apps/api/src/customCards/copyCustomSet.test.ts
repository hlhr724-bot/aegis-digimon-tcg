import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CustomSetPage, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardFacts } from "#api/customCards/createCardBody.fixture";
import { createFaceImage } from "#api/customCards/createFaceImage.fixture";
import { customStorageLimits } from "#api/customCards/customStorageLimits";
import {
  startCustomCardsServer,
  type CustomCardsServer,
  type CustomCardsUser,
} from "#api/customCards/startCustomCardsServer.fixture";

let server: CustomCardsServer;
let author: CustomCardsUser;
let player: CustomCardsUser;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  server = await startCustomCardsServer();
  author = await server.createUser("Author");
  player = await server.createUser("Player");
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await server.close();
});

const facts = { ...customCardFacts, maxCountInDeck: 50 };
const mainDeck = Array<string>(50).fill("#001");
const getCopyRequest = (setId: string, user?: CustomCardsUser) => ({
  method: "POST",
  path: `/account/custom-sets/${setId}/copies`,
  user,
});

function allowCopies(setId: string): Promise<OwnCustomSet> {
  return server.read({
    method: "PATCH",
    path: `/account/custom-sets/${setId}`,
    user: author,
    body: { allowsCopies: true },
  });
}

function readPage(setId: string, user: CustomCardsUser): Promise<CustomSetPage> {
  return server.read({ method: "GET", path: `/community/custom-sets/${setId}`, user });
}

async function createSourceSet(): Promise<string> {
  const { setId } = await server.createSet({ user: author });
  const art = await server.upload({ user: author, setId, bytes: createFaceImage({ seed: 90 }) });
  const { hash } = (await art.json()) as { hash: string };
  await server.addCard({ user: author, setId, artMode: "framed", artImageHash: hash, facts });
  await server.read({
    method: "PUT",
    path: `/account/custom-sets/${setId}/showcase-decks/source-deck`,
    user: author,
    body: { name: "Tide rush", mainDeck, eggDeck: ["BT1-001"] },
  });
  await server.read({
    method: "PUT",
    path: `/account/custom-sets/${setId}/keywords/${randomUUID()}`,
    user: author,
    body: { name: "Tidal", reminder: "A mark of the sea.", script: null },
  });
  await server.publish({ user: author, setId });
  return setId;
}

it("copies a published set into an independent draft that its new owner can edit and publish", async () => {
  const sourceId = await createSourceSet();
  await allowCopies(sourceId);
  expect(await readPage(sourceId, player)).toMatchObject({ canCopy: true });
  expect(await readPage(sourceId, author)).toMatchObject({ canCopy: false });

  const source = await server.read<OwnCustomSet>({
    method: "GET",
    path: `/account/custom-sets/${sourceId}`,
    user: author,
  });
  const iconImageHash = source.cards[0]!.faceImageHash;
  await server.read({
    method: "PATCH",
    path: `/account/custom-sets/${sourceId}`,
    user: author,
    body: { iconImageHash },
  });
  const copy = await server.read<OwnCustomSet>(getCopyRequest(sourceId, player));
  expect(copy).toMatchObject({
    name: source.name,
    setCode: source.setCode,
    authorName: "Player",
    visibility: "draft",
    latestBuild: null,
    builds: [],
    allowsCopies: false,
    iconImageHash,
    publishBlockers: [],
  });
  expect(copy.setId).not.toBe(sourceId);
  expect(copy.cards.map((card) => ({ ...card, updatedAt: 0 }))).toEqual(
    source.cards.map((card) => ({ ...card, updatedAt: 0 })),
  );
  expect(copy.showcaseDecks).toMatchObject([{ name: "Tide rush", mainDeck }]);
  expect(copy.keywords).toMatchObject([{ name: "Tidal", script: null }]);
  expect(copy.showcaseDecks[0]!.deckId).not.toBe("source-deck");

  const { artImageHash, faceImageHash, artMode } = copy.cards[0]!;
  await server.addCard({ user: player, setId: copy.setId, facts: { ...facts, playCost: 2 }, artMode, artImageHash });
  await server.publish({ user: player, setId: copy.setId });
  await server.call({ method: "DELETE", path: `/account/custom-sets/${sourceId}`, user: author });
  for (const hash of [artImageHash, faceImageHash]) {
    const image = { method: "GET", path: `/community/custom-sets/images/${hash}`, user: player };
    expect((await server.call(image)).status).toBe(200);
  }
});

it("refuses a copy without permission, with unpublished changes, in Draft or without an account", async () => {
  const setId = await createSourceSet();
  const refused = { status: 403, error: "copy_not_allowed" };
  expect(await server.getFailure(getCopyRequest(setId, player))).toEqual(refused);
  expect((await server.call(getCopyRequest(setId))).status).toBe(401);

  await allowCopies(setId);
  await server.addCard({ user: author, setId, cardNumber: 2 });
  expect(await readPage(setId, player)).toMatchObject({ canCopy: false });
  expect(await server.getFailure(getCopyRequest(setId, player))).toEqual(refused);

  await server.publish({ user: author, setId });
  expect(await readPage(setId, player)).toMatchObject({ canCopy: true });
  await server.read({
    method: "PATCH",
    path: `/account/custom-sets/${setId}`,
    user: author,
    body: { visibility: "draft" },
  });
  expect(await server.getFailure(getCopyRequest(setId, player))).toEqual({ status: 404, error: "set_not_found" });
});

it("keeps the set limit and the image limit of the new owner", async () => {
  const setId = await createSourceSet();
  await allowCopies(setId);
  const listSets = { method: "GET", path: "/account/custom-sets", user: player };
  const limitReached = { status: 409, error: "limit_reached" };

  const collector = await server.createUser("Collector");
  const imageLimit = customStorageLimits.imageBytesPerAccount;
  Object.assign(customStorageLimits, { imageBytesPerAccount: 1 });
  try {
    expect(await server.getFailure(getCopyRequest(setId, collector))).toEqual(limitReached);
  } finally {
    Object.assign(customStorageLimits, { imageBytesPerAccount: imageLimit });
  }

  for (let copies = 0; copies < 3; copies += 1) {
    await server.read(getCopyRequest(setId, player));
  }
  expect(await server.getFailure(getCopyRequest(setId, player))).toEqual(limitReached);
  expect((await server.read<{ sets: unknown[] }>(listSets)).sets).toHaveLength(3);
});
