import { vi } from "vitest";

type Responses = Record<string, unknown>;

export function stubCustomCardsFetch(responses: Responses) {
  const fetchStub = vi.fn<typeof fetch>(async (input) => {
    const { pathname } = new URL(input instanceof Request ? input.url : String(input), "http://localhost");
    const path = Object.keys(responses).find((suffix) => pathname.endsWith(suffix));
    return path === undefined
      ? new Response(JSON.stringify({ error: "not_found" }), { status: 404 })
      : new Response(JSON.stringify(responses[path]), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchStub);
  return fetchStub;
}
