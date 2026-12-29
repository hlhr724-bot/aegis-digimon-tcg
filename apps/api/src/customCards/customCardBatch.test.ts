import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import {
  createCardBody,
  customCardFacts,
  startCustomCardsServer,
  type CustomCardsServer,
  type CustomCardsUser,
} from "#api/customCards/customCardsServer.fixture";

let server: CustomCardsServer;
let author: CustomCardsUser;
let setPath: string;

const nameFacts = (name: string) => ({ ...customCardFacts, name });

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  server = await startCustomCardsServer();
  author = await server.createUser("Author");
  setPath = `/account/custom-sets/${(await server.createSet({ user: author })).setId}`;
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await server.close();
});

function sendCards(cards: unknown, user: CustomCardsUser | undefined = author): Promise<Response> {
  return server.call({ method: "POST", path: `${setPath}/cards`, user, body: { cards } });
}

function putCard(cardNumber: number): Promise<unknown> {
  return server.read({
    method: "PUT",
    path: `${setPath}/cards/${cardNumber}`,
    user: author,
    body: createCardBody(),
  });
}

async function listNumbers(): Promise<number[]> {
  const { cards } = await server.read<OwnCustomSet>({ method: "GET", path: setPath, user: author });
  return cards.map(({ cardNumber }) => cardNumber);
}

describe("creating many custom cards at once", () => {
  it("numbers the cards after the highest number and returns the whole set", async () => {
    await putCard(2);
    await putCard(7);
    const response = await sendCards([nameFacts("  Wavemon "), nameFacts("Foamon")]);
    expect(response.status).toBe(200);
    const set = (await response.json()) as OwnCustomSet;
    expect(set).toMatchObject({ cardCount: 4 });
    expect(set.cards.slice(2)).toMatchObject([
      { cardNumber: 8, facts: { name: "Wavemon" }, artMode: "none", faceImageHash: null, script: null },
      { cardNumber: 9, facts: { name: "Foamon" }, artImageHash: null, scriptProblems: [] },
    ]);
    expect(set.publishBlockers).toContainEqual({ code: "face_missing", cardNumber: 9 });
  });

  it("fills a set up to its limit and says how many cards fit when a batch is too large", async () => {
    await putCard(1);
    for (const count of [120, 121]) {
      const refused = await sendCards(Array(count).fill(customCardFacts));
      expect([refused.status, await refused.json()]).toEqual([409, { error: "limit_reached", freeCardSlots: 119 }]);
    }
    expect(await listNumbers()).toEqual([1]);
    expect((await sendCards(Array(119).fill(customCardFacts))).status).toBe(200);
    expect(await listNumbers()).toHaveLength(120);
  });

  it("counts the numbers left after the highest one", async () => {
    await putCard(998);
    const refused = await sendCards(Array(2).fill(customCardFacts));
    expect([refused.status, await refused.json()]).toEqual([409, { error: "limit_reached", freeCardSlots: 1 }]);
    expect((await sendCards([customCardFacts])).status).toBe(200);
    expect(await listNumbers()).toEqual([998, 999]);
  });

  it.each([
    [
      "facts that a single save refuses",
      { ...customCardFacts, dp: 1000 },
      "invalid_facts",
      { path: ["cards", 1, "dp"], code: "not_applicable" },
    ],
    ["a value that is not a card", null, "invalid_facts", { path: ["cards", 1], code: "invalid_type" }],
    ["blocked text", nameFacts("fuck"), "name_not_allowed", { path: ["cards", 1], code: "invalid_value" }],
  ])("saves no card and names the refused one for %s", async (_, card, error, problem) => {
    const refused = await sendCards([customCardFacts, card]);
    expect([refused.status, await refused.json()]).toEqual([422, { error, problems: [problem] }]);
    expect(await listNumbers()).toEqual([]);
  });

  it.each([undefined, {}, []])("refuses %j in place of the cards", async (cards) => {
    const refused = await sendCards(cards);
    expect([refused.status, await refused.json()]).toEqual([400, { error: "invalid_request" }]);
  });

  it("answers only the owner, and only while custom cards are on", async () => {
    const other = await server.createUser("Other");
    for (const count of [1, 121]) {
      expect((await sendCards(Array(count).fill(customCardFacts), other)).status).toBe(404);
    }
    const signedOut = await server.call({
      method: "POST",
      path: `${setPath}/cards`,
      body: { cards: [customCardFacts] },
    });
    expect(signedOut.status).toBe(401);
    vi.stubEnv("AEGIS_CUSTOM_CARDS", "off");
    expect(await (await sendCards([customCardFacts])).json()).toEqual({ error: "not_available" });
  });

  it("slows down an account that sends many batches", async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 11; attempt += 1) {
      statuses.push((await sendCards([])).status);
    }
    expect(statuses.at(-1)).toBe(429);
  });
});
