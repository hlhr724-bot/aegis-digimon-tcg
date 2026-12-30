import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { getOfficialCustomScript } from "@aegis/shared/customCards/script/getOfficialCustomScript";
import { CustomBuildStore } from "#api/customCards/CustomBuildStore";
import { createCardBody, customCardFacts } from "#api/customCards/createCardBody.fixture";
import {
  startCustomCardsServer,
  type CustomCardsServer,
  type CustomCardsUser,
} from "#api/customCards/startCustomCardsServer.fixture";

let server: CustomCardsServer;
let author: CustomCardsUser;
let other: CustomCardsUser;
let setId: string;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  server = await startCustomCardsServer();
  author = await server.createUser("Author");
  other = await server.createUser("Other");
  ({ setId } = await server.createSet({ user: author }));
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await server.close();
});

type BuildRequest = Omit<Parameters<CustomCardsServer["createBuild"]>[0], "user" | "setId">;

const createBuild = (request: BuildRequest = {}) => server.createBuild({ user: author, setId, ...request });
const getOwnSet = () =>
  server.read<OwnCustomSet>({ method: "GET", path: `/account/custom-sets/${setId}`, user: author });
const getPayload = (build: number, user?: CustomCardsUser) =>
  server.read<CustomBuildPayload>({ method: "GET", path: `/community/custom-sets/${setId}/builds/${build}`, user });

describe("custom set builds", () => {
  it("reports every publish blocker", async () => {
    expect(await createBuild()).toEqual({ ok: false, blockers: [{ code: "no_cards" }] });
    await server.read({
      method: "PUT",
      path: `/account/custom-sets/${setId}/cards/3`,
      user: author,
      body: createCardBody({ artMode: "framed", script: "{" }),
    });
    await server.read({
      method: "PUT",
      path: `/account/custom-sets/${setId}/showcase-decks/starter`,
      user: author,
      body: { name: "Starter", mainDeck: ["#009"], eggDeck: [] },
    });
    const blockers = [
      { code: "face_missing", cardNumber: 3 },
      { code: "art_missing", cardNumber: 3 },
      { code: "script_invalid", cardNumber: 3 },
      { code: "showcase_deck_invalid", deckId: "starter" },
    ];
    expect(await createBuild()).toEqual({ ok: false, blockers });
    expect(await createBuild({ kind: "preview" })).toEqual({ ok: false, blockers });
    expect((await getOwnSet()).publishBlockers).toEqual(blockers);
  });

  it("publishes definitions, scripts and showcase decks under numbered versions", async () => {
    const script = JSON.stringify(getOfficialCustomScript("AD1-001"));
    for (let cardNumber = 1; cardNumber <= 12; cardNumber += 1) {
      await server.addCard({ user: author, setId, cardNumber, script: cardNumber === 1 ? script : null });
    }
    const mainDeck = Array.from({ length: 12 }, (_, index) => `#${String(index + 1).padStart(3, "0")}`)
      .flatMap((entry) => [entry, entry, entry, entry])
      .concat("BT1-010", "BT1-010");
    await server.read({
      method: "PUT",
      path: `/account/custom-sets/${setId}/showcase-decks/starter`,
      user: author,
      body: { name: "Starter", mainDeck, eggDeck: ["BT1-001"] },
    });
    expect(await createBuild({ notes: "First tide" })).toMatchObject({
      ok: true,
      build: { setId, build: 1, version: 1, notes: "First tide", cardCount: 12, manualCount: 11 },
    });
    const payload = await getPayload(1);
    expect(payload).toMatchObject({ setCode: "TBR", name: "Tidebreakers", authorName: "Author", version: 1 });
    expect(payload.cards[0]).toMatchObject({
      definition: { cardId: `CC${setId}B1-001`, custom: { isScripted: true, setCode: "TBR" } },
      compiled: { coverage: "full" },
    });
    expect(payload.cards[1]).toMatchObject({ definition: { custom: { isScripted: false } }, compiled: null });
    expect(payload.showcaseDecks[0]!.mainDeck.slice(3, 5)).toEqual([`CC${setId}B1-001`, `CC${setId}B1-002`]);
    expect(payload.byteSize).toBeGreaterThan(1000);
  });

  it.each([
    ["Mistmon", "Mistmon", false],
    ["Mistmon", "Mistmon", true],
    ["agumon", "Agumon", false],
    ["agumon", "Agumon", true],
    ["agumon", "agumon", false],
  ] as const)(
    "drops printed-only %s on publish with stored name %s and repeated active path %s",
    async (name, storedName, repeat) => {
      const printed = "[Digivolve] [" + name + "]: Cost 2";
      const active = "[Digivolve] [Mournmon]: Cost 3";
      const effectText = (repeat ? [printed, printed, active] : [printed, active]).join("\n");
      const inactive = { namesExact: [storedName], isAlternate: true, cost: 2 };
      const mourn = { namesExact: ["Mournmon"], isAlternate: true, cost: 3 };
      const script = JSON.stringify({
        effects: [],
        digivolutionRequirement: repeat ? [inactive, inactive, mourn] : [inactive, mourn],
        printedOnlyClauses: [{ text: printed, section: CustomTextSection.EFFECT.value, occurrence: 0 }],
      });
      await server.addCard({ user: author, setId, facts: { ...customCardFacts, effectText }, script });
      await server.publish({ user: author, setId });
      expect((await getPayload(1)).cards[0]?.compiled?.digivolutionRequirement).toEqual(
        repeat ? [inactive, mourn] : [mourn],
      );
    },
  );

  it("publishes a printed credit without changing the owner of the set", async () => {
    await server.addCard({ user: author, setId, facts: { ...customCardFacts, creatorName: "  A. Costa  " } });
    await server.publish({ user: author, setId });
    const payload = await getPayload(1);
    expect(payload.authorName).toBe("Author");
    expect(payload.cards[0]?.definition.custom.creatorName).toBe("A. Costa");
  });

  it("counts a card without effect text as scripted without a script", async () => {
    await server.addCard({ user: author, setId, facts: { ...customCardFacts, effectText: "" } });
    expect(await server.publish({ user: author, setId })).toMatchObject({ cardCount: 1, manualCount: 0 });
    expect((await getPayload(1)).cards[0]).toMatchObject({
      definition: { custom: { isScripted: true } },
      compiled: null,
    });
  });

  it("publishes the official definition fields of an ACE, two forms, no level and a raised copy limit", async () => {
    const digimon = { ...customCardFacts, kind: "Digimon", dp: 7000, effectText: "", colors: ["Blue", "Red", "Green"] };
    const ace = { ...digimon, level: 6, overflowMemory: 4, form: "God", secondForm: "Appmon" };
    await server.addCard({ user: author, setId, facts: ace });
    await server.addCard({ user: author, setId, cardNumber: 2, facts: { ...digimon, maxCountInDeck: 50 } });
    await server.publish({ user: author, setId });
    const [aceDefinition, shapeless] = (await getPayload(1)).cards.map(({ definition }) => definition);
    expect(aceDefinition).toMatchObject({
      isAce: true,
      overflowMemory: 4,
      forms: ["God", "Appmon"],
      colors: ["Blue", "Red", "Green"],
      maxCountInDeck: 4,
    });
    expect(shapeless).toMatchObject({ maxCountInDeck: 50, evoCosts: [] });
    expect(shapeless).not.toHaveProperty("level");
    expect(shapeless).not.toHaveProperty("isAce");
  });

  it("publishes a Dual Card as scripted only when its Option side has a Main effect", async () => {
    const facts = {
      ...customCardFacts,
      kind: "Digimon",
      level: 5,
      dp: 7000,
      effectText: "[On Play] Draw 1.",
      optionName: "Tidal Crash",
      optionEffectText: "[Main] Draw 1.",
      optionColors: ["Blue"],
    };
    const formatScript = (triggers: string[]) =>
      JSON.stringify({
        effects: triggers.map((trigger) => ({
          trigger,
          actions: [{ kind: "Draw", controller: "mine", amount: 1 }],
        })),
      });
    await server.addCard({ user: author, setId, facts, script: formatScript(["OnPlay"]) });
    await server.addCard({ user: author, setId, cardNumber: 2, facts, script: formatScript(["OnPlay", "Main"]) });
    expect(await server.publish({ user: author, setId })).toMatchObject({ cardCount: 2, manualCount: 1 });
    const [withoutMain, complete] = (await getPayload(1)).cards;
    expect(withoutMain).toMatchObject({
      definition: { kinds: ["Digimon", "Option"], dualEffect: "Tidal Crash", custom: { isScripted: false } },
      compiled: null,
    });
    expect(complete).toMatchObject({
      definition: { optionEffect: "[Main] Draw 1.", custom: { isScripted: true } },
      compiled: { effects: [{ trigger: "OnPlay" }, { trigger: "Main" }] },
    });
  });

  it("moves the set to unlisted, locks its code and keeps published payloads unchanged", async () => {
    await server.addCard({ user: author, setId });
    await server.publish({ user: author, setId });
    expect(await getOwnSet()).toMatchObject({ visibility: "unlisted", latestBuild: { version: 1 } });
    const path = `/account/custom-sets/${setId}`;
    expect(await server.getFailure({ method: "PATCH", path, user: author, body: { setCode: "SEA" } })).toEqual({
      status: 409,
      error: "set_code_locked",
    });
    const published = await getPayload(1);
    await server.addCard({ user: author, setId, facts: { ...customCardFacts, name: "Stormmon" } });
    await server.read({ method: "PATCH", path, user: author, body: { name: "Renamed" } });
    await server.addCard({ user: author, setId, cardNumber: 2 });
    expect(await getPayload(1)).toEqual(published);
    expect(await server.publish({ user: author, setId, kind: "preview" })).toMatchObject({ build: 2, version: null });
    expect(await server.publish({ user: author, setId })).toMatchObject({ build: 3, version: 2 });
    expect(await getPayload(1)).toEqual(published);
    expect((await getPayload(3)).cards[0]!.definition.nameEn).toBe("Stormmon");
    expect(await server.read({ method: "GET", path: `/community/custom-sets/${setId}` })).toMatchObject({
      latestBuild: { build: 3, version: 2 },
      builds: [{ build: 3 }, { build: 1 }],
    });
  });

  it("withdraws published versions and images from other players while a set is private", async () => {
    await server.addCard({ user: author, setId });
    const published = await server.publish({ user: author, setId });
    const { updatedAt } = await getOwnSet();
    const payload = await getPayload(1);
    const hash = payload.cards[0]!.definition.custom.faceImageHash;
    const path = `/account/custom-sets/${setId}`;
    const buildPath = `/community/custom-sets/${setId}/builds/1`;
    const setVisibility = (value: CustomSetVisibility) =>
      server.read<OwnCustomSet>({ method: "PATCH", path, user: author, body: { visibility: value } });
    expect(await setVisibility(CustomSetVisibility.DRAFT.value)).toMatchObject({ updatedAt });
    const builds = new CustomBuildStore(server.accounts);
    const reference = { setId, build: 1 };
    expect(
      (await builds.getRoomSet({ reference, accountId: other.id, playMode: CustomPlayMode.QUEUE.value }))?.isAllowed,
    ).toBe(false);
    expect(
      (await builds.getRoomSet({ reference, accountId: author.id, playMode: CustomPlayMode.BOT.value }))?.isAllowed,
    ).toBe(true);
    expect((await server.call({ method: "GET", path: buildPath, user: other })).status).toBe(404);
    expect((await server.call({ method: "GET", path: buildPath })).status).toBe(404);
    expect(await getPayload(1, author)).toEqual(payload);
    const imagePath = `/community/custom-sets/images/${hash}`;
    expect((await server.call({ method: "GET", path: imagePath, user: other })).status).toBe(404);
    expect(await setVisibility(CustomSetVisibility.UNLISTED.value)).toMatchObject({ updatedAt });
    expect(await getPayload(1, other)).toEqual(payload);
    expect((await server.call({ method: "GET", path: imagePath, user: other })).status).toBe(200);
    expect(await server.publish({ user: author, setId })).toEqual(published);
    expect((await getOwnSet()).builds).toHaveLength(1);
  });

  it("keeps a preview private and reuses it while the draft is unchanged", async () => {
    await server.addCard({ user: author, setId });
    const preview = await server.publish({ user: author, setId, kind: "preview" });
    expect(await server.publish({ user: author, setId, kind: "preview" })).toEqual(preview);
    expect(await getOwnSet()).toMatchObject({ visibility: "draft", latestBuild: null, builds: [preview] });
    expect((await getPayload(1, author)).kind).toBe("preview");
    for (const user of [other, undefined]) {
      expect(
        await server.getFailure({ method: "GET", path: `/community/custom-sets/${setId}/builds/1`, user }),
      ).toEqual({ status: 404, error: "build_not_found" });
    }
    await server.addCard({ user: author, setId, facts: { ...customCardFacts, playCost: 2 } });
    expect(await server.publish({ user: author, setId, kind: "preview" })).toMatchObject({ build: 2 });
    expect(await server.publish({ user: author, setId })).toMatchObject({ build: 3, version: 1 });
    expect(await server.publish({ user: author, setId, kind: "preview" })).toMatchObject({ build: 3 });
  });

  it("keeps the newest twenty previews and every published build", async () => {
    await server.addCard({ user: author, setId });
    await server.publish({ user: author, setId });
    await server.accounts.pool.query(
      `INSERT INTO custom_set_builds
         (set_id, build, kind, notes, card_count, manual_count, byte_size, colors, content_hash, payload, created_at)
       VALUES ${Array.from({ length: 20 }, (_, index) => `('${setId}',${index + 2},'preview','',1,1,1,'[]','','{}',1)`).join(",")}`,
    );
    await server.publish({ user: author, setId, kind: "preview" });
    const builds = (await getOwnSet()).builds.map(({ build }) => build);
    expect(builds).toEqual([...Array.from({ length: 20 }, (_, index) => 22 - index), 1]);
  });

  it("checks the draft again when it builds", async () => {
    await server.addCard({ user: author, setId });
    const { updatedAt } = await getOwnSet();
    const setFacts = (facts: unknown) =>
      server.accounts.pool.query("UPDATE custom_set_cards SET facts=$1", [JSON.stringify(facts)]);
    const build = {
      method: "POST",
      path: `/account/custom-sets/${setId}/builds`,
      user: author,
      body: { kind: "published", notes: "", expectedUpdatedAt: updatedAt },
    };
    await setFacts({ ...customCardFacts, playCost: 99 });
    expect(await server.getFailure(build)).toEqual({ status: 422, error: "invalid_facts" });
    await setFacts({ ...customCardFacts, name: "fuck" });
    expect(await server.getFailure(build)).toEqual({ status: 422, error: "name_not_allowed" });
    await setFacts(customCardFacts);
    await server.accounts.pool.query("UPDATE custom_set_cards SET script='{'");
    expect(await createBuild()).toEqual({ ok: false, blockers: [{ code: "script_invalid", cardNumber: 1 }] });
  });

  it("publishes only the revision that the author reviewed", async () => {
    await server.addCard({ user: author, setId });
    const reviewed = await getOwnSet();
    const publishReviewed = {
      method: "POST",
      path: `/account/custom-sets/${setId}/builds`,
      user: author,
      body: { kind: "published", notes: "", expectedUpdatedAt: reviewed.updatedAt },
    };
    await server.addCard({ user: author, setId, cardNumber: 2 });
    expect(await server.getFailure(publishReviewed)).toEqual({ status: 409, error: "set_changed" });
    expect(await getOwnSet()).toMatchObject({ visibility: "draft", latestBuild: null, builds: [] });
    expect(await server.publish({ user: author, setId })).toMatchObject({ version: 1, cardCount: 2 });
  });

  it("requires the reviewed revision to publish but not to preview", async () => {
    await server.addCard({ user: author, setId });
    const build = { method: "POST", path: `/account/custom-sets/${setId}/builds`, user: author };
    for (const expectedUpdatedAt of [undefined, null, "1", -1]) {
      expect(await server.getFailure({ ...build, body: { kind: "published", notes: "", expectedUpdatedAt } })).toEqual({
        status: 400,
        error: "invalid_request",
      });
    }
    expect(await server.read({ ...build, body: { kind: "preview", notes: "" } })).toMatchObject({ ok: true });
  });

  it("gives every content change its own revision, even within one millisecond", async () => {
    const path = `/account/custom-sets/${setId}`;
    const showcaseDeck = { method: "PUT", path: `${path}/showcase-decks/starter`, user: author };
    const card = await server.addCard({ user: author, setId });
    vi.spyOn(Date, "now").mockReturnValue(card.updatedAt);
    const changes = [
      () => server.read({ method: "POST", path: `${path}/cards`, user: author, body: { cards: [customCardFacts] } }),
      () => server.addCard({ user: author, setId, facts: { ...customCardFacts, name: "Stormmon" } }),
      () => server.addCard({ user: author, setId, artMode: "none", faceImageHash: null }),
      () => server.read({ method: "PATCH", path, user: author, body: { name: "Renamed" } }),
      () => server.read({ method: "PATCH", path, user: author, body: { setCode: "SEA" } }),
      () => server.read({ ...showcaseDeck, body: { name: "Starter", mainDeck: ["#001"], eggDeck: [] } }),
      () => server.call({ ...showcaseDeck, method: "DELETE" }),
      async () => {
        const [first] = (await getOwnSet()).cards;
        return server.call({
          method: "DELETE",
          path: `${path}/cards/1`,
          user: author,
          body: { expectedUpdatedAt: first!.updatedAt },
        });
      },
    ];
    let { updatedAt } = await getOwnSet();
    for (const change of changes) {
      await change();
      const changed = await getOwnSet();
      expect(changed.updatedAt).toBeGreaterThan(updatedAt);
      updatedAt = changed.updatedAt;
    }
    expect((await getOwnSet()).cards.map(({ cardNumber }) => cardNumber)).toEqual([2]);
  });

  it("shows no unpublished changes right after several edits and a publish in one millisecond", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.now());
    await server.addCard({ user: author, setId });
    await server.addCard({ user: author, setId, cardNumber: 2 });
    await server.publish({ user: author, setId });
    const published = await getOwnSet();
    expect(published.latestBuild!.createdAt).toBeGreaterThanOrEqual(published.updatedAt);
  });

  it("tells rooms which accounts may play a build in which mode", async () => {
    const builds = new CustomBuildStore(server.accounts);
    await server.addCard({ user: author, setId });
    await server.publish({ user: author, setId, kind: CustomBuildKind.PREVIEW.value });
    type AccessParams = { build: number; accountId: string | null; playMode: CustomPlayMode };
    async function isAllowed({ build, accountId, playMode }: AccessParams) {
      return (await builds.getRoomSet({ reference: { setId, build }, accountId, playMode }))?.isAllowed;
    }
    expect(await isAllowed({ build: 1, accountId: author.id, playMode: CustomPlayMode.BOT.value })).toBe(true);
    expect(await isAllowed({ build: 1, accountId: author.id, playMode: CustomPlayMode.QUEUE.value })).toBe(false);
    expect(await isAllowed({ build: 1, accountId: other.id, playMode: CustomPlayMode.BOT.value })).toBe(false);
    expect(await isAllowed({ build: 1, accountId: null, playMode: CustomPlayMode.BOT.value })).toBe(false);
    await server.publish({ user: author, setId });
    expect(
      await builds.getRoomSet({
        reference: { setId, build: 2 },
        accountId: null,
        playMode: CustomPlayMode.QUEUE.value,
      }),
    ).toEqual({
      set: {
        setId,
        build: 2,
        version: 1,
        name: "Tidebreakers",
        authorName: "Author",
        cardCount: 1,
        manualCount: 1,
        byteSize: expect.any(Number),
      },
      isAllowed: true,
    });
    await server.accounts.pool.query("UPDATE custom_sets SET moderation_state='blocked'");
    expect(await isAllowed({ build: 1, accountId: author.id, playMode: CustomPlayMode.BOT.value })).toBe(false);
    expect(await isAllowed({ build: 2, accountId: other.id, playMode: CustomPlayMode.QUEUE.value })).toBe(false);
    expect(await isAllowed({ build: 9, accountId: other.id, playMode: CustomPlayMode.QUEUE.value })).toBeUndefined();
    expect(await builds.loadPayload({ setId, build: 2 })).toMatchObject({ build: 2 });
    expect(await builds.loadPayload({ setId, build: 9 })).toBeUndefined();
  });
});
