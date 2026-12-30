import { vi } from "vitest";

type LabRequest = { query: URLSearchParams; body: unknown };
type LabHandler = (request: LabRequest) => unknown;
type LabResponses = Record<string, LabHandler>;

export function stubLabFetch(responses: LabResponses) {
  const requests: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input, init) => {
      const { pathname, searchParams } = new URL(String(input), "http://localhost");
      const request = `${init?.method ?? "GET"} ${pathname}`;
      requests.push(request);
      const handler = responses[request];
      if (!handler) {
        return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
      }
      const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      const response = await handler({ query: searchParams, body });
      return response instanceof Response ? response : new Response(JSON.stringify(response ?? null));
    }),
  );
  return requests;
}
