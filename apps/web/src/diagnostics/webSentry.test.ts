import { afterEach, expect, it, vi } from "vitest";
import { ClientErrorKind } from "@aegis/shared/clientErrors/ClientErrorKind";

const send = vi.fn<typeof fetch>(async () => new Response("{}"));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

it("only sends code locations, match context and typed connectivity details", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0);
  send.mockClear();
  vi.stubGlobal("fetch", send);
  vi.stubEnv("VITE_SENTRY_DSN", "https://example@127.0.0.1/1");
  const { webSentry } = await import("@/diagnostics/webSentry");
  webSentry.capture({
    kind: ClientErrorKind.RENDER.value,
    stack:
      "TypeError: private-data\n    at privateFn (https://example.org/private-data/main.js?access_token=private-data:21:4)",
    message: "private-data",
    signature: "private-data",
    userAgent: "private-data",
    route: "/private-data",
    occurredAt: "",
    release: "",
    roomId: "room-5",
  });
  webSentry.capture({
    kind: ClientErrorKind.ERROR.value,
    message: "Error: Tolerated removeChild of a node moved by foreign code",
    stack: "private-data",
    signature: "private-data",
    userAgent: "",
    route: "",
    occurredAt: "",
    release: "",
  });
  webSentry.capture({
    kind: ClientErrorKind.RENDER.value,
    message: "TypeError: Failed to fetch dynamically imported module: https://example.org/assets/Lobby-private-data.js",
    stack: "private-data",
    signature: "private-data",
    userAgent: "",
    route: "",
    occurredAt: "",
    release: "",
  });
  webSentry.capture({
    kind: ClientErrorKind.ERROR.value,
    message: "Error: ResizeObserver loop completed with undelivered notifications.",
    stack: "private-data",
    signature: "private-data",
    userAgent: "",
    route: "",
    occurredAt: "",
    release: "",
  });
  webSentry.reconnectFailed({
    roomId: "room-5",
    matchId: "00000001-0000-4000-8000-000000000000",
    attempts: 4,
    closeCode: 1006,
    offlineMs: 2100,
    hiddenAtDrop: false,
    onlineAtDrop: true,
  });
  webSentry.reconnectFailed({ roomId: "room-finished", gameOver: true, attempts: 1, closeCode: 1006 });
  webSentry.connectionLatency({
    roomId: "room-5",
    pingCount: 12,
    medianMs: 180,
    p95Ms: 7_200,
    maxMs: 9_000,
    slowReplyCount: 2,
  });
  webSentry.reconnectSucceeded({
    source: "socket",
    roomId: "room-5",
    closeCode: 1006,
    attempts: 3,
    offlineMs: 7_000,
    hiddenAtDrop: true,
    onlineAtDrop: true,
  });
  webSentry.roomError({ code: 4002, roomId: "room-5" });
  webSentry.joinFailed({
    error: Object.assign(new Error("illegal deck: private-data"), { code: 525 }),
    mode: "casual",
    ranked: false,
    betaBattle: true,
    elapsedMs: 28_000,
  });
  webSentry.stateDecodeFailed({
    error: new Error("a 'Permanent' was expected, but 'ArraySchema' was provided in PlayerState#breeding"),
    messageKind: "patch",
    msSinceStateReset: 40,
    stateResets: 1,
    roomId: "room-5",
  });
  webSentry.stateDecodeFailed({
    error: new Error("private-data"),
    messageKind: "message",
    stateResets: 0,
    roomId: "room-5",
  });
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(10), { timeout: 5000 });
  const bodies = send.mock.calls.map(([, options]) => String(options?.body)).join("\n");
  expect(bodies).toContain("room-5");
  expect(bodies).toContain("main.js");
  expect(bodies).toContain("00000001-0000-4000-8000-000000000000");
  expect(bodies).toContain("reconnect_failed");
  const recovered = send.mock.calls.find(([, options]) => String(options?.body).includes("dom_mutation_recovered"));
  expect(String(recovered?.[1]?.body)).toContain('"level":"warning"');
  const chunkFailure = send.mock.calls.find(([, options]) => String(options?.body).includes("chunk_load_failed"));
  expect(String(chunkFailure?.[1]?.body)).toContain('"level":"warning"');
  expect(bodies).not.toContain("ResizeObserver");
  expect(bodies).not.toContain("room-finished");
  expect(bodies).toContain('"attempts":4');
  expect(bodies).toContain('"close_code":"1006"');
  expect(bodies).toContain('"hidden_at_drop":"false"');
  expect(bodies).toContain('"ping_p95":"<12000"');
  expect(bodies).toContain('"routine_sample":"false"');
  expect(bodies).toContain('"slowReplyCount":2');
  expect(bodies).toContain("reconnect_succeeded");
  expect(bodies).toContain('"offline":"<15000"');
  expect(bodies).toContain('"error_code":"4002"');
  expect(bodies).toContain("join_failed");
  expect(bodies).toContain('"join_mode":"casual"');
  expect(bodies).toContain('"error_code":"525"');
  expect(bodies).toContain('"elapsedMs":28000');
  expect(bodies).toContain("state_decode_failed");
  expect(bodies).toContain('"schema_field":"PlayerState#breeding"');
  expect(bodies).toContain('"since_state_reset":"<1000"');
  expect(bodies).toContain('"since_state_reset":"never"');
  expect(bodies).not.toContain("private-data");
  expect(bodies).not.toContain("privateFn");
  expect(send.mock.calls[0]?.[1]).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer" });
});

it("drops cancelled requests and names known failure reasons", async () => {
  send.mockClear();
  vi.stubGlobal("fetch", send);
  vi.stubEnv("VITE_SENTRY_DSN", "https://example@127.0.0.1/1");
  const { webSentry } = await import("@/diagnostics/webSentry");
  const report = { signature: "", userAgent: "", route: "", occurredAt: "", release: "" };
  const stack = "Error\n    at run (https://example.org/assets/main.js:21:4)";
  webSentry.capture({
    ...report,
    kind: ClientErrorKind.UNHANDLED_REJECTION.value,
    message: "AbortError: signal is aborted without reason",
    stack,
  });
  webSentry.capture({
    ...report,
    kind: ClientErrorKind.ARENA_3D_FALLBACK.value,
    message: "Error: Arena 3D fallback: contextLost",
    stack,
  });
  webSentry.capture({
    ...report,
    kind: ClientErrorKind.ERROR.value,
    message: "Error: Bot match did not start before the deadline (status connected)",
    stack,
  });
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2), { timeout: 5000 });
  const bodies = send.mock.calls.map(([, options]) => String(options?.body)).join("\n");
  expect(bodies).not.toContain("AbortError");
  expect(bodies).toContain('"reason":"contextLost"');
  expect(bodies).toContain('"reason":"connected"');
});

it("samples slow connections and long reconnections", async () => {
  const random = vi.spyOn(Math, "random").mockReturnValue(0.5);
  send.mockClear();
  vi.stubGlobal("fetch", send);
  vi.stubEnv("VITE_SENTRY_DSN", "https://example@127.0.0.1/1");
  const { webSentry } = await import("@/diagnostics/webSentry");
  const slowConnection = { pingCount: 12, medianMs: 180, p95Ms: 7_200, maxMs: 9_000, slowReplyCount: 2 };
  webSentry.connectionLatency(slowConnection);
  webSentry.reconnectSucceeded({ source: "socket", attempts: 3, offlineMs: 7_000 });
  random.mockReturnValue(0.05);
  webSentry.connectionLatency({ ...slowConnection, slowReplyCount: 0 });
  webSentry.connectionLatency({ ...slowConnection, roomId: "room-sampled" });
  await vi.waitFor(() => expect(send).toHaveBeenCalled(), { timeout: 5000 });
  expect(send).toHaveBeenCalledTimes(1);
  expect(String(send.mock.calls[0]?.[1]?.body)).toContain("room-sampled");
});

it("always reports an unreachable prompt and samples a reachable one", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  send.mockClear();
  vi.stubGlobal("fetch", send);
  vi.stubEnv("VITE_SENTRY_DSN", "https://example@127.0.0.1/1");
  const { webSentry } = await import("@/diagnostics/webSentry");
  const prompt = { kind: "selectCards", viewportWidth: 1366, viewportHeight: 641 };
  webSentry.promptUnanswered({ ...prompt, state: "visible", roomId: "room-visible" });
  webSentry.promptUnanswered({ ...prompt, state: "held_by_animation", roomId: "room-held" });
  await vi.waitFor(() => expect(send).toHaveBeenCalled(), { timeout: 5000 });
  expect(send).toHaveBeenCalledTimes(1);
  const body = String(send.mock.calls[0]?.[1]?.body);
  expect(body).toContain("room-held");
  expect(body).toContain('"prompt_state":"held_by_animation"');
  expect(body).toContain('"prompt_kind":"selectCards"');
  expect(body).toContain('"viewportWidth":1366');
});

it("makes no request without a DSN", async () => {
  vi.stubEnv("VITE_SENTRY_DSN", "");
  send.mockClear();
  vi.stubGlobal("fetch", send);
  const { webSentry } = await import("@/diagnostics/webSentry");
  webSentry.capture({
    kind: ClientErrorKind.ERROR.value,
    message: "Error: Tolerated removeChild of a node moved by foreign code",
    stack: "private-data",
    signature: "private-data",
    userAgent: "",
    route: "",
    occurredAt: "",
    release: "",
  });
  webSentry.reconnectFailed({ roomId: "room-5" });
  await vi.dynamicImportSettled();
  expect(send).not.toHaveBeenCalled();
});
