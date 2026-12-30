import { randomUUID } from "node:crypto";
import type { CustomBuildResponse } from "@aegis/shared/customCards/CustomBuildContracts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomKeywordContents } from "@aegis/shared/customCards/CustomKeywordContracts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { customCardFacts } from "#api/customCards/createCardBody.fixture";
import {
  startCustomCardsServer,
  type CustomCardsServer,
  type CustomCardsUser,
} from "#api/customCards/startCustomCardsServer.fixture";

let server: CustomCardsServer;
let author: CustomCardsUser;
let setId: string;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  server = await startCustomCardsServer();
  author = await server.createUser("Author");
  ({ setId } = await server.createSet({ user: author }));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await server.close();
});

const drawScript = JSON.stringify({
  effects: [{ trigger: "WhenAttacking", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] }],
});
const tidalKeyword = { name: "Tidal", reminder: "When this Digimon attacks, draw 1 card.", script: drawScript };
const tidalCard = {
  facts: {
    ...customCardFacts,
    kind: "Digimon",
    level: 3,
    dp: 3000,
    effectText: "＜Tidal＞",
  },
  script: JSON.stringify({ effects: [{ trigger: "Static", customKeywords: ["Tidal"], actions: [] }] }),
};

type KeywordRequest = { keywordId?: string; body?: Partial<CustomKeywordContents> };

function createPutRequest({ keywordId = randomUUID(), body }: KeywordRequest = {}) {
  return {
    method: "PUT",
    path: `/account/custom-sets/${setId}/keywords/${keywordId}`,
    user: author,
    body: { ...tidalKeyword, ...body },
  };
}

describe("custom keywords of a set", () => {
  it("publishes a card with a keyword of its set", async () => {
    const keywordId = randomUUID();
    const saved = await server.read<OwnCustomSet>(createPutRequest({ keywordId }));
    expect(saved.keywords).toEqual([{ keywordId, ...tidalKeyword }]);
    const card = await server.addCard({ user: author, setId, ...tidalCard });
    expect(card.scriptProblems).toEqual([]);
    const { build } = await server.publish({ user: author, setId });
    const path = `/community/custom-sets/${setId}/builds/${build}`;
    const payload = await server.read<CustomBuildResponse>({ method: "GET", path, user: author });
    expect(payload.keywords).toMatchObject([
      { keywordId, name: "Tidal", effects: [{ trigger: "WhenAttacking", actions: [{ kind: "Draw" }] }] },
    ]);
    expect(payload.cards[0]?.definition.custom.isScripted).toBe(true);
  });

  it("marks cards that use a renamed or deleted keyword", async () => {
    const keywordId = randomUUID();
    await server.addCard({ user: author, setId, ...tidalCard });
    const added = await server.read<OwnCustomSet>(createPutRequest({ keywordId }));
    expect(added.publishBlockers).toEqual([]);
    const renamed = await server.read<OwnCustomSet>(createPutRequest({ keywordId, body: { name: "Undertow" } }));
    expect(renamed.publishBlockers).toEqual([{ code: "script_invalid", cardNumber: 1 }]);
    expect((await server.read<OwnCustomSet>(createPutRequest({ keywordId }))).publishBlockers).toEqual([]);
    const request = { ...createPutRequest({ keywordId }), method: "DELETE", body: undefined };
    const deleted = await server.read<OwnCustomSet>(request);
    expect(deleted.keywords).toEqual([]);
    expect(deleted.publishBlockers).toEqual([{ code: "script_invalid", cardNumber: 1 }]);
    expect(await server.getFailure(request)).toEqual({ status: 404, error: CustomCardsError.KEYWORD_NOT_FOUND.value });
  });

  it.each([
    { reason: "an official name", body: { name: "Blocker" }, error: CustomCardsError.INVALID_KEYWORD.value },
    { reason: "a repeated name", body: { name: "TIDAL" }, error: CustomCardsError.INVALID_KEYWORD.value },
    {
      reason: "effects that a keyword cannot have",
      body: { name: "Undertow", script: tidalCard.script },
      error: CustomCardsError.INVALID_KEYWORD.value,
    },
    { reason: "a blocked word", body: { name: "Hitler" }, error: CustomCardsError.NAME_NOT_ALLOWED.value },
  ])("refuses $reason", async ({ body, error }) => {
    await server.read(createPutRequest());
    expect(await server.getFailure(createPutRequest({ body }))).toEqual({ status: 422, error });
  });

  it("limits the keywords of a set and keeps other accounts out", async () => {
    for (let i = 0; i < customCardLimits.keywordsPerSet; i++) {
      await server.read(createPutRequest({ body: { name: `Tidal ${String.fromCharCode(65 + i)}` } }));
    }
    expect(await server.getFailure(createPutRequest())).toEqual({
      status: 409,
      error: CustomCardsError.LIMIT_REACHED.value,
    });
    const other = await server.createUser("Other");
    expect(await server.getFailure({ ...createPutRequest(), user: other })).toEqual({
      status: 404,
      error: CustomCardsError.SET_NOT_FOUND.value,
    });
  });
});
