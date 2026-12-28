import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomScriptSuggestion } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import {
  startCustomCardsServer,
  type CustomCardsServer,
  type CustomCardsUser,
} from "#api/customCards/customCardsServer.fixture";

vi.setConfig({ testTimeout: 120_000 });

let server: CustomCardsServer;
let author: CustomCardsUser;
let path: string;

beforeEach(async () => {
  vi.stubEnv("AEGIS_CUSTOM_CARDS", "everyone");
  server = await startCustomCardsServer();
  author = await server.createUser("Author");
  path = `/account/custom-sets/${(await server.createSet({ user: author })).setId}/script-suggestions`;
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await server.close();
});

describe("script suggestions", () => {
  it("suggests a complete script for official wording", async () => {
    const suggestion = await server.read<CustomScriptSuggestion>({
      method: "POST",
      path,
      user: author,
      body: { effectText: "[On Play] <Draw 1>" },
    });
    expect(suggestion).toMatchObject({
      isComplete: true,
      clauses: [{ section: "effect", text: "[On Play] <Draw 1>", match: "exact" }],
    });
    expect(JSON.parse(suggestion.script ?? "")).toMatchObject({ effects: [{ trigger: "OnPlay" }] });
  });

  it("suggests a partial script when one clause is unknown", async () => {
    const suggestion = await server.read<CustomScriptSuggestion>({
      method: "POST",
      path,
      user: author,
      body: { effectText: "[Main] Shuffle your hand into the sun.", inheritedEffectText: "<Jamming>" },
    });
    expect(suggestion.isComplete).toBe(false);
    expect(suggestion.clauses.map(({ section, match }) => [section, match])).toEqual([
      ["effect", "none"],
      ["inherited", "exact"],
    ]);
    expect(suggestion.script).toContain("Jamming");
  });

  it("reads the link effect and the link requirement of a Link card", async () => {
    const suggestion = await server.read<CustomScriptSuggestion>({
      method: "POST",
      path,
      user: author,
      body: { linkEffectText: "[When Linking] <Draw 1>.", linkRequirementText: "[Link] [Appmon] trait: Cost 1" },
    });
    expect(suggestion).toMatchObject({ isComplete: true, clauses: [{ section: "link", match: "exact" }] });
    expect(JSON.parse(suggestion.script ?? "")).toMatchObject({
      effects: [{ trigger: "WhenLinking", isLinked: true }],
      linkRequirement: [{ traits: ["Appmon"], cost: 1 }],
    });
  });

  it("answers only the author of the set", async () => {
    const other = await server.createUser("Other");
    const body = { effectText: "<Blocker>" };
    expect(await server.getFailure({ method: "POST", path, user: other, body })).toEqual({
      status: 404,
      error: "set_not_found",
    });
    expect((await server.call({ method: "POST", path, body })).status).toBe(401);
  });

  it("rejects text that is too long or not text", async () => {
    const tooLong = "a".repeat(customCardLimits.cardTextMaxLength + 1);
    const tooLongRequirement = "a".repeat(customCardLimits.linkRequirementMaxLength + 1);
    for (const body of [
      { effectText: tooLong },
      { inheritedEffectText: 5 },
      { securityEffectText: null },
      { linkRequirementText: tooLongRequirement },
    ]) {
      expect((await server.getFailure({ method: "POST", path, user: author, body })).status).toBe(400);
    }
  });

  it("limits a burst to 30 requests", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.now());
    const statuses: number[] = [];
    for (let request = 0; request < 31; request += 1) {
      statuses.push((await server.call({ method: "POST", path, user: author, body: {} })).status);
    }
    vi.restoreAllMocks();
    expect(statuses).toEqual([...Array<number>(30).fill(200), 429]);
  });
});
