import { afterEach, describe, expect, it, vi } from "vitest";
import { customCardRoutes } from "@aegis/shared/customCards/customCardRoutes";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { getCustomCardsErrorKey } from "@/customCards/api/getCustomCardsErrorKey";

afterEach(() => vi.unstubAllGlobals());

function stubResponse(createResponse: () => Response) {
  const fetchStub = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => createResponse());
  vi.stubGlobal("fetch", fetchStub);
  return fetchStub;
}

describe("the custom cards client", () => {
  it("has a method for every route except the image address", () => {
    const routeNames = Object.keys(customCardRoutes).filter((name) => name !== "getImage");
    expect(Object.keys(customCardsApi).sort()).toEqual(routeNames.sort());
  });

  it("fills the path, sends the session and encodes the body", async () => {
    const fetchStub = stubResponse(() => new Response(null, { status: 204 }));
    await customCardsApi.updateSet({ setId: "K7M4Q2XP", request: { name: "Tide" } });
    const [url, init] = fetchStub.mock.calls[0]!;
    expect(url).toMatch(/\/account\/custom-sets\/K7M4Q2XP$/);
    expect(init).toMatchObject({ method: "PATCH", credentials: "include", body: '{"name":"Tide"}' });
  });

  it("sends the typed card text to get a script suggestion", async () => {
    const suggestion = { script: null, clauses: [], isComplete: false };
    const fetchStub = stubResponse(() => new Response(JSON.stringify(suggestion)));
    const request = { effectText: "[On Play] Draw 1 card." };
    await expect(customCardsApi.suggestScript({ setId: "K7M4Q2XP", request })).resolves.toEqual(suggestion);
    const [url, init] = fetchStub.mock.calls[0]!;
    expect(url).toMatch(/\/account\/custom-sets\/K7M4Q2XP\/script-suggestions$/);
    expect(init).toMatchObject({ method: "POST", credentials: "include", body: JSON.stringify(request) });
  });

  it("sends an image as bytes and a search as a query", async () => {
    const fetchStub = stubResponse(() => new Response("{}"));
    await customCardsApi.uploadImage({ setId: "K7M4Q2XP", request: new Uint8Array([1, 2]) });
    await customCardsApi.listListedSets({ search: " tide ", page: 2 });
    expect(fetchStub.mock.calls[0]![1]).toMatchObject({ headers: { "Content-Type": "image/jpeg" } });
    expect(fetchStub.mock.calls[1]![0]).toMatch(/\/community\/custom-sets\?search=tide&page=2$/);
  });

  it("explains a refusal and falls back to general advice", async () => {
    stubResponse(() => new Response('{"error":"limit_reached"}', { status: 409 }));
    const refusal = await customCardsApi.listMySets().catch((error: unknown) => error);
    expect(getCustomCardsErrorKey(refusal)).toBe("customCards.error.limitReached");
    expect(getCustomCardsErrorKey(new Error("offline"))).toBe("customCards.error.generic");
  });
});
