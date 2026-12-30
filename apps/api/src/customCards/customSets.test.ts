import { CustomPublishBlockerCode } from "@aegis/shared/customCards/CustomPublishBlockerCode";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getOfficialCustomScript } from "@aegis/shared/customCards/script/getOfficialCustomScript";
import type {
  CustomSetCard,
  OwnCustomSet,
  UpdateCustomSetResponse,
} from "@aegis/shared/customCards/CustomSetContracts";
import { createCardBody, customCardFacts } from "#api/customCards/createCardBody.fixture";
import {
  startCustomCardsServer,
  type CustomCardsServer,
  type CustomCardsUser,
} from "#api/customCards/startCustomCardsServer.fixture";

let server: CustomCardsServer;
let author: CustomCardsUser;
let other: CustomCardsUser;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  server = await startCustomCardsServer();
  author = await server.createUser("Author");
  other = await server.createUser("Other");
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await server.close();
});

const setBody = { setCode: "TBR", name: "Tidebreakers", description: "A set about the sea." };

describe("own custom sets", () => {
  it("refuses stale set details without invalidating newly generated faces", async () => {
    const initial = await server.createSet({ user: author });
    const { setId, setCode, name, description } = initial;
    const expectedDetails = { setCode, name, description };
    const request = { method: "PATCH", path: "/account/custom-sets/" + setId, user: author };
    await server.read({ ...request, body: { setCode: "SEA", name: "Seaside", expectedDetails } });
    const card = await server.addCard({ user: author, setId });
    const stale = { ...request, body: { ...expectedDetails, description: "Earlier tab", expectedDetails } };
    expect(await server.getFailure(stale)).toEqual({ status: 409, error: CustomCardsError.SET_CHANGED.value });
    const current = await server.read<OwnCustomSet>({ ...request, method: "GET" });
    expect(current).toMatchObject({ name: "Seaside", setCode: "SEA", description });
    expect(current.cards[0]?.faceImageHash).toBe(card.faceImageHash);
    expect(current.cards[0]?.updatedAt).toBe(card.updatedAt);
  });

  it("creates, updates and lists a draft set", async () => {
    const set = await server.createSet({ user: author });
    expect(set).toMatchObject({
      setCode: "TBR",
      authorName: "Author",
      visibility: "draft",
      latestBuild: null,
      listing: { status: "none", note: null },
      moderation: { state: "ok", note: null },
      cards: [],
      publishBlockers: [{ code: "no_cards" }],
    });
    const path = `/account/custom-sets/${set.setId}`;
    expect(
      await server.read({ method: "PATCH", path, user: author, body: { name: "Deep Sea", setCode: "SEA" } }),
    ).toMatchObject({ name: "Deep Sea", setCode: "SEA", description: "" });
    expect(await server.read({ method: "GET", path: "/account/custom-sets", user: author })).toMatchObject({
      sets: [{ setId: set.setId, name: "Deep Sea", cardCount: 0 }],
    });
    expect(await server.getFailure({ method: "PATCH", path, user: author, body: { visibility: "unlisted" } })).toEqual({
      status: 409,
      error: "not_published",
    });
    expect((await server.call({ method: "PATCH", path, user: author, body: { visibility: "listed" } })).status).toBe(
      400,
    );
  });

  it("refuses a fourth set, also when requests arrive together", async () => {
    const requests = Array.from({ length: 6 }, () =>
      server.call({ method: "POST", path: "/account/custom-sets", user: author, body: setBody }),
    );
    const statuses = (await Promise.all(requests)).map((response) => response.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(3);
    expect(statuses.filter((status) => status === 409)).toHaveLength(3);
    expect(
      await server.getFailure({ method: "POST", path: "/account/custom-sets", user: author, body: setBody }),
    ).toEqual({ status: 409, error: "limit_reached" });
  });

  it("refuses malformed and blocked set text", async () => {
    for (const [change, status, error] of [
      [{ name: "" }, 400, "invalid_request"],
      [{ name: "x".repeat(41) }, 400, "invalid_request"],
      [{ description: 3 }, 400, "invalid_request"],
      [{ setCode: "BT" }, 400, "invalid_request"],
      [{ name: "fuck" }, 422, "name_not_allowed"],
      [{ description: "fuck" }, 422, "name_not_allowed"],
    ] as const) {
      expect(
        await server.getFailure({
          method: "POST",
          path: "/account/custom-sets",
          user: author,
          body: { ...setBody, ...change },
        }),
      ).toEqual({ status, error });
    }
  });

  it("hides a draft set from everyone but its owner", async () => {
    const { setId } = await server.createSet({ user: author });
    for (const [method, path, body] of [
      ["GET", `/account/custom-sets/${setId}`, undefined],
      ["PATCH", `/account/custom-sets/${setId}`, { name: "Mine" }],
      ["DELETE", `/account/custom-sets/${setId}`, undefined],
      ["GET", `/community/custom-sets/${setId}`, undefined],
      ["PUT", `/account/custom-sets/library/${setId}`, undefined],
      ["PUT", `/account/custom-sets/${setId}/cards/1`, createCardBody()],
    ] as const) {
      expect(await server.getFailure({ method, path, user: other, body })).toEqual({
        status: 404,
        error: "set_not_found",
      });
    }
  });

  it("deletes a set, frees its slot and keeps its published build readable", async () => {
    const setId = await server.createPublishedSet({ user: author });
    await server.publish({ user: author, setId, kind: "preview" });
    await server.addCard({ user: author, setId, cardNumber: 2 });
    const preview = await server.publish({ user: author, setId, kind: "preview" });
    expect((await server.call({ method: "DELETE", path: `/account/custom-sets/${setId}`, user: author })).status).toBe(
      204,
    );
    expect(await server.read({ method: "GET", path: "/account/custom-sets", user: author })).toEqual({ sets: [] });
    expect((await server.call({ method: "GET", path: `/community/custom-sets/${setId}`, user: author })).status).toBe(
      404,
    );
    expect(await server.read({ method: "GET", path: `/community/custom-sets/${setId}/builds/1` })).toMatchObject({
      version: 1,
    });
    expect(
      (
        await server.call({
          method: "GET",
          path: `/community/custom-sets/${setId}/builds/${preview.build}`,
          user: author,
        })
      ).status,
    ).toBe(404);
  });
});

describe("custom set cards", () => {
  let setId: string;
  let cards: string;

  beforeEach(async () => {
    ({ setId } = await server.createSet({ user: author }));
    cards = `/account/custom-sets/${setId}/cards`;
  });

  it("saves, replaces and deletes a card", async () => {
    await server.read({ method: "PUT", path: `${cards}/7`, user: author, body: createCardBody() });
    const card = await server.read<CustomSetCard>({
      method: "PUT",
      path: `${cards}/7`,
      user: author,
      body: createCardBody({ facts: { ...customCardFacts, name: "  Wavemon ", colors: ["Red", "Blue"] } }),
    });
    expect(card).toMatchObject({ cardNumber: 7, facts: { name: "Wavemon" }, scriptProblems: [] });
    const path = `/account/custom-sets/${setId}`;
    expect(await server.read({ method: "GET", path, user: author })).toMatchObject({
      cardCount: 1,
      colors: ["Red", "Blue"],
      cards: [card],
      publishBlockers: [{ code: CustomPublishBlockerCode.FACE_MISSING.value, cardNumber: 7 }],
    });
    const remove = { method: "DELETE", path: cards + "/7", user: author, body: { expectedUpdatedAt: card.updatedAt } };
    expect((await server.call(remove)).status).toBe(204);
    expect(await server.getFailure(remove)).toEqual({
      status: 404,
      error: "card_not_found",
    });
  });

  it("refuses stale image jobs and reserves the number even after deletion", async () => {
    const path = `${cards}/7`;
    const put = { method: "PUT" as const, path, user: author, body: createCardBody() };
    const first = await server.read<CustomSetCard>(put);
    const stale = { ...put, body: { ...put.body, expectedUpdatedAt: first.updatedAt } };
    const saved = await server.read<CustomSetCard>({
      ...put,
      body: createCardBody({ facts: { ...customCardFacts, name: "Changed" } }),
    });
    expect(saved.updatedAt).toBeGreaterThan(first.updatedAt);
    expect(await server.getFailure(stale)).toEqual({ status: 409, error: CustomCardsError.CARD_CHANGED.value });
    const remove = { method: "DELETE", path, user: author };
    expect(await server.getFailure(remove)).toMatchObject({ status: 400 });
    expect(await server.getFailure({ ...remove, body: { expectedUpdatedAt: first.updatedAt } })).toEqual({
      status: 409,
      error: CustomCardsError.CARD_CHANGED.value,
    });
    expect(await server.getFailure({ ...put, body: { ...put.body, expectedUpdatedAt: null } })).toEqual({
      status: 409,
      error: CustomCardsError.CARD_CHANGED.value,
    });
    expect(await server.read({ method: "GET", path: `/account/custom-sets/${setId}`, user: author })).toMatchObject({
      cards: [saved],
    });
    expect((await server.call({ ...remove, body: { expectedUpdatedAt: saved.updatedAt } })).status).toBe(204);
    for (const request of [put, stale]) {
      expect(await server.getFailure(request)).toEqual({ status: 409, error: CustomCardsError.CARD_CHANGED.value });
    }
    expect(
      await server.read({ method: "POST", path: cards, user: author, body: { cards: [customCardFacts] } }),
    ).toMatchObject({ retiredCardNumbers: [7], cards: [{ cardNumber: 8 }] });
  });

  it("wraps batch numbering past 999 without reusing retired cards", async () => {
    const last = await server.addCard({ user: author, setId, cardNumber: 999 });
    await server.addCard({ user: author, setId, cardNumber: 2 });
    expect(
      (
        await server.call({
          method: "DELETE",
          path: cards + "/999",
          user: author,
          body: { expectedUpdatedAt: last.updatedAt },
        })
      ).status,
    ).toBe(204);
    const saved = await server.read<OwnCustomSet>({
      method: "POST",
      path: cards,
      user: author,
      body: { cards: [customCardFacts, customCardFacts] },
    });
    expect(saved.retiredCardNumbers).toEqual([999]);
    expect(saved.cards.map((card) => card.cardNumber)).toEqual([1, 2, 3]);
  });

  it("requires new faces after a code change and rejects renders from the previous code", async () => {
    const previous = await server.addCard({ user: author, setId });
    const path = "/account/custom-sets/" + setId;
    const changed = await server.read<UpdateCustomSetResponse>({
      method: "PATCH",
      path,
      user: author,
      body: { setCode: "SEA" },
    });
    expect(changed.invalidatedFaces).toEqual([
      { cardNumber: 1, updatedAt: previous.updatedAt, faceImageHash: previous.faceImageHash },
    ]);
    expect(changed.cards[0]!.updatedAt).toBeGreaterThan(previous.updatedAt);
    expect(changed.cards[0]?.faceImageHash).toBeNull();
    expect(changed.publishBlockers).toContainEqual({
      code: CustomPublishBlockerCode.FACE_MISSING.value,
      cardNumber: 1,
    });
    const body = { ...createCardBody(), expectedSetCode: "TBR", expectedUpdatedAt: null };
    expect(await server.getFailure({ method: "PUT", path: cards + "/2", user: author, body })).toEqual({
      status: 409,
      error: CustomCardsError.CARD_CHANGED.value,
    });
    await server.addCard({ user: author, setId });
    const renamed = await server.read<OwnCustomSet>({
      method: "PATCH",
      path,
      user: author,
      body: { description: "New description" },
    });
    expect(renamed.cards[0]?.faceImageHash).toBeTruthy();
    expect(renamed.publishBlockers).toEqual([]);
  });

  it("rejects the older editor revision and accepts consecutive updates from the current one", async () => {
    const path = cards + "/1";
    const put = { method: "PUT" as const, path, user: author };
    const first = await server.read<CustomSetCard>({ ...put, body: createCardBody() });
    const save = {
      ...put,
      body: {
        ...createCardBody({ facts: { ...customCardFacts, name: "Updated name" } }),
        expectedUpdatedAt: first.updatedAt,
      },
    };
    const updated = await server.read<CustomSetCard>(save);
    expect(
      await server.getFailure({ ...put, body: { ...createCardBody(), expectedUpdatedAt: first.updatedAt } }),
    ).toEqual({ status: 409, error: CustomCardsError.CARD_CHANGED.value });
    const saved = await server.read<CustomSetCard>({
      ...put,
      body: { ...save.body, expectedUpdatedAt: updated.updatedAt },
    });
    expect(saved.updatedAt).toBeGreaterThan(updated.updatedAt);
    expect(saved.facts.name).toBe("Updated name");
  });

  it("returns facts problems with their codes", async () => {
    const response = await server.call({
      method: "PUT",
      path: `${cards}/1`,
      user: author,
      body: createCardBody({ facts: { ...customCardFacts, name: "", dp: 1000 } }),
    });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: "invalid_facts",
      problems: [
        { path: ["name"], code: "required" },
        { path: ["dp"], code: "not_applicable" },
      ],
    });
  });

  it("refuses blocked text in facts and in script strings", async () => {
    const script = JSON.stringify({
      effects: [{ trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1, raw: "fuck" }] }],
    });
    const dualFacts = {
      ...customCardFacts,
      kind: "Digimon",
      level: 4,
      dp: 5_000,
      effectText: "[On Play] Draw 1 card.",
      optionName: "Signal Flood",
      optionEffectText: "[Main] Draw 1 card.",
      optionColors: ["Blue"],
    };
    for (const change of [
      { facts: { ...customCardFacts, name: "fuck" } },
      { facts: { ...customCardFacts, creatorName: "fuck" } },
      { facts: { ...customCardFacts, effectText: "fuck" } },
      { facts: { ...customCardFacts, types: ["fuck"] } },
      { facts: { ...dualFacts, form: "Champion", secondForm: "fuck" } },
      { facts: { ...dualFacts, optionName: "fuck" } },
      { facts: { ...dualFacts, optionEffectText: "[Main] fuck" } },
      { script },
    ]) {
      expect(
        await server.getFailure({ method: "PUT", path: `${cards}/1`, user: author, body: createCardBody(change) }),
      ).toEqual({ status: 422, error: "name_not_allowed" });
    }
  });

  it("saves invalid scripts with their problems and valid scripts without any", async () => {
    const save = (script: string) =>
      server.read<CustomSetCard>({
        method: "PUT",
        path: `${cards}/1`,
        user: author,
        body: createCardBody({ script }),
      });
    expect(await save("{")).toMatchObject({ script: "{", scriptProblems: [{ code: "invalid_json" }] });
    expect(await save('{"\\u0000": 1}')).toMatchObject({ scriptProblems: [{}, {}] });
    const action = { kind: "Draw", controller: "mine", amount: 1 };
    const oversize = JSON.stringify({
      effects: Array(150).fill({ trigger: "OnPlay", raw: "x".repeat(120), actions: [action] }),
    });
    expect((await save(oversize)).scriptProblems.map(({ code }) => code)).toContain("too_large");
    const set = await server.read<OwnCustomSet>({
      method: "GET",
      path: `/account/custom-sets/${setId}`,
      user: author,
    });
    expect(set.publishBlockers).toContainEqual({ code: "script_invalid", cardNumber: 1 });
    expect(await save(JSON.stringify(getOfficialCustomScript("AD1-001")))).toMatchObject({ scriptProblems: [] });
    expect(
      await server.getFailure({
        method: "PUT",
        path: `${cards}/1`,
        user: author,
        body: createCardBody({ script: " ".repeat(65 * 1024) }),
      }),
    ).toEqual({ status: 413, error: "script_too_large" });
  });

  it("limits the cards of a set and their numbers", async () => {
    await server.accounts.pool.query(
      `INSERT INTO custom_set_cards (set_id, card_number, facts, art_mode, script_problems, updated_at)
       VALUES ${Array.from({ length: 120 }, (_, index) => `('${setId}',${index + 1},'{"colors":["Red"]}','none','[]',1)`).join(",")}`,
    );
    const put = (cardNumber: number | string) =>
      server.call({ method: "PUT", path: `${cards}/${cardNumber}`, user: author, body: createCardBody() });
    expect((await put(120)).status).toBe(200);
    const refused = await put(121);
    expect([refused.status, await refused.json()]).toEqual([409, { error: "limit_reached" }]);
    for (const cardNumber of ["0", "1000", "1.5", "x"]) {
      expect((await put(cardNumber)).status).toBe(400);
    }
  });

  it("keeps at most three showcase decks", async () => {
    const path = `/account/custom-sets/${setId}/showcase-decks`;
    const deck = { name: "Starter", mainDeck: ["#001", "BT1-010"], eggDeck: ["BT1-001"] };
    for (const deckId of ["a", "b", "c", "a"]) {
      expect(await server.read({ method: "PUT", path: `${path}/${deckId}`, user: author, body: deck })).toEqual({
        deckId,
        ...deck,
      });
    }
    expect(await server.getFailure({ method: "PUT", path: `${path}/d`, user: author, body: deck })).toEqual({
      status: 409,
      error: "limit_reached",
    });
    expect((await server.call({ method: "DELETE", path: `${path}/a`, user: author })).status).toBe(204);
    expect(await server.getFailure({ method: "DELETE", path: `${path}/a`, user: author })).toEqual({
      status: 404,
      error: "deck_not_found",
    });
  });
});
