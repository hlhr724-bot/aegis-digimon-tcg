import { buildSentryTags } from "@aegis/shared/diagnostics/buildSentryTags";
import { ClientErrorKind } from "@aegis/shared/clientErrors/ClientErrorKind";
import type { ClientErrorReport } from "@aegis/shared/clientErrors/ClientErrorReport";
import { buildSentryException } from "@aegis/shared/diagnostics/buildSentryException";
import type { ConnectionReport } from "@aegis/shared/protocol/ConnectionReport";
import { UnansweredPromptState } from "@/diagnostics/UnansweredPromptState";
import { getJoinFailureCode } from "@/diagnostics/getJoinFailureCode";
import { isChunkLoadError } from "@/clientErrors/isChunkLoadError";
import type { RoomLivenessSummary } from "@/net/watchRoomLiveness";

type ReconnectFailure = Partial<ConnectionReport> & { roomId?: string; matchId?: string; gameOver?: boolean };

type LatencyReport = RoomLivenessSummary & { roomId?: string; matchId?: string };

type MatchContext = { roomId?: string; matchId?: string };

type ReconnectSuccess = Partial<ConnectionReport> & MatchContext & { source: "socket" | "saved_session" };

type JoinFailure = { error: unknown; mode: string; ranked: boolean; betaBattle: boolean; elapsedMs: number };

type RoomError = MatchContext & { code: number };

type StateDecodeFailure = MatchContext & {
  error: Error;
  messageKind: string;
  msSinceStateReset?: number;
  stateResets: number;
};

type UnansweredPrompt = MatchContext & {
  kind: string;
  state: UnansweredPromptState;
  viewportWidth: number;
  viewportHeight: number;
};

const ROUTINE_LATENCY_SAMPLE_RATE = 0.01;
const NOTABLE_LATENCY_SAMPLE_RATE = 0.1;
const RECONNECT_SAMPLE_RATE = 0.1;
const REACHABLE_PROMPT_SAMPLE_RATE = 0.05;
const LATENCY_BUCKETS_MS = [250, 500, 1_000, 3_000, 6_000, 12_000];
const OFFLINE_BUCKETS_MS = [1_000, 5_000, 15_000, 30_000, 60_000, 120_000];
const NOTABLE_OFFLINE_MS = 5_000;
const SCHEMA_MISMATCH = /a '(\w{1,40})' was expected, but '(\w{1,40})' was provided in ([\w#]{1,80})/;

function bucket(ms: number, limits: number[]): string {
  const ceiling = limits.find((limit) => ms < limit);
  return ceiling === undefined ? `>=${limits.at(-1)}` : `<${ceiling}`;
}

function latencyBucket(ms: number): string {
  return bucket(ms, LATENCY_BUCKETS_MS);
}

const TOLERATED_MUTATION = /^Error: Tolerated (removeChild|insertBefore) of a node moved by foreign code$/;
const WEBGL_CONTEXT_FAILURE = /^Error: THREE\.WebGLRenderer: Error creating WebGL context/;
const BENIGN_RESIZE_OBSERVER_LOOP = /^(Error: )?ResizeObserver loop/;
const CANCELLED_REQUEST = /^AbortError:/;
const KNOWN_FAILURE_REASON =
  /^Error: (?:Arena 3D fallback: (\w{1,40})|Bot match did not start before the deadline \(status (\w{1,40})\))$/;

const ENVIRONMENT_FAILURES = [
  {
    matches: (message: string) => TOLERATED_MUTATION.test(message),
    category: "dom_mutation_recovered",
    summary: "Recovered from an external DOM mutation",
  },
  { matches: isChunkLoadError, category: "chunk_load_failed", summary: "Could not download a page chunk" },
  {
    matches: (message: string) => WEBGL_CONTEXT_FAILURE.test(message),
    category: "webgl_unavailable",
    summary: "The browser refused a WebGL context",
  },
];

async function createClient() {
  const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
  if (!dsn) {
    return;
  }
  const { BrowserClient, makeFetchTransport, defaultStackParser } = await import("@sentry/browser");
  const client = new BrowserClient({
    dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
    release: import.meta.env.VITE_AEGIS_REVISION,
    integrations: [],
    stackParser: defaultStackParser,
    transport: makeFetchTransport,
    transportOptions: { fetchOptions: { referrerPolicy: "no-referrer", credentials: "omit" } },
    sendClientReports: false,
  });
  client.init();
  return { client, parseStack: defaultStackParser };
}

const ready = createClient().catch(() => undefined);

export const webSentry = {
  capture({ kind, stack, matchId, roomId, message }: ClientErrorReport) {
    if (BENIGN_RESIZE_OBSERVER_LOOP.test(message)) {
      return;
    }
    if (kind === ClientErrorKind.UNHANDLED_REJECTION.value && CANCELLED_REQUEST.test(message)) {
      return;
    }
    const environmentFailure =
      kind === ClientErrorKind.ERROR.value || kind === ClientErrorKind.RENDER.value
        ? ENVIRONMENT_FAILURES.find((failure) => failure.matches(message))
        : undefined;
    if (environmentFailure) {
      void ready
        .then((sdk) =>
          sdk?.client.captureEvent({
            level: "warning",
            message: environmentFailure.summary,
            tags: buildSentryTags({ category: environmentFailure.category, matchId, roomId }),
          }),
        )
        .catch(() => undefined);
      return;
    }
    const knownReason = KNOWN_FAILURE_REASON.exec(message);
    const reason = knownReason?.[1] ?? knownReason?.[2];
    void ready
      .then((sdk) => {
        if (!sdk) {
          return;
        }
        const event = buildSentryException({
          category: kind,
          stack,
          message,
          matchId,
          roomId,
          parseStack: sdk.parseStack,
        });
        sdk.client.captureEvent({ ...event, tags: { ...event.tags, ...(reason && { reason }) } });
      })
      .catch(() => undefined);
  },
  joinFailed({ error, mode, ranked, betaBattle, elapsedMs }: JoinFailure) {
    void ready
      .then((sdk) =>
        sdk?.client.captureEvent({
          level: "warning",
          message: "Could not join a match room",
          tags: {
            ...buildSentryTags({ category: "join_failed" }),
            join_mode: mode,
            ranked: String(ranked),
            beta_battle: String(betaBattle),
            error_code: getJoinFailureCode({ error }),
            error_name: error instanceof Error ? error.name : "unknown",
          },
          extra: { elapsedMs },
        }),
      )
      .catch(() => undefined);
  },
  reconnectFailed({
    matchId,
    roomId,
    closeCode,
    attempts,
    offlineMs,
    hiddenAtDrop,
    onlineAtDrop,
    gameOver,
  }: ReconnectFailure) {
    if (gameOver) {
      return;
    }
    void ready
      .then((sdk) => {
        if (!sdk) {
          return;
        }
        const tags = buildSentryTags({ category: "reconnect_failed", matchId, roomId });
        sdk.client.captureEvent({
          level: "warning",
          message: "Could not reconnect to match",
          tags: {
            ...tags,
            ...(closeCode !== undefined && { close_code: String(closeCode) }),
            ...(hiddenAtDrop !== undefined && { hidden_at_drop: String(hiddenAtDrop) }),
            ...(onlineAtDrop !== undefined && { online_at_drop: String(onlineAtDrop) }),
            ...(gameOver !== undefined && { game_over: String(gameOver) }),
            reconnect_source: closeCode === undefined ? "saved_session" : "socket",
          },
          extra: { closeCode, attempts, offlineMs, hiddenAtDrop, onlineAtDrop },
        });
      })
      .catch(() => undefined);
  },
  connectionLatency({ matchId, roomId, ...summary }: LatencyReport) {
    const notable = summary.slowReplyCount > 0 || summary.closedSilentMs !== undefined;
    if (Math.random() >= (notable ? NOTABLE_LATENCY_SAMPLE_RATE : ROUTINE_LATENCY_SAMPLE_RATE)) {
      return;
    }
    void ready
      .then((sdk) =>
        sdk?.client.captureEvent({
          level: "info",
          message: "Match connection latency",
          tags: {
            ...buildSentryTags({ category: "connection_latency", matchId, roomId }),
            ping_median: latencyBucket(summary.medianMs),
            ping_p95: latencyBucket(summary.p95Ms),
            ping_max: latencyBucket(summary.maxMs),
            slow_replies: String(summary.slowReplyCount > 0),
            closed_silent: String(summary.closedSilentMs !== undefined),
            routine_sample: String(!notable),
          },
          extra: summary,
        }),
      )
      .catch(() => undefined);
  },
  reconnectSucceeded({
    matchId,
    roomId,
    source,
    closeCode,
    attempts,
    offlineMs,
    hiddenAtDrop,
    onlineAtDrop,
  }: ReconnectSuccess) {
    const notable = (attempts ?? 0) > 1 || (offlineMs ?? 0) >= NOTABLE_OFFLINE_MS;
    if (Math.random() >= RECONNECT_SAMPLE_RATE) {
      return;
    }
    void ready
      .then((sdk) =>
        sdk?.client.captureEvent({
          level: "info",
          message: "Reconnected to match",
          tags: {
            ...buildSentryTags({ category: "reconnect_succeeded", matchId, roomId }),
            reconnect_source: source,
            routine_sample: String(!notable),
            ...(closeCode !== undefined && { close_code: String(closeCode) }),
            ...(offlineMs !== undefined && { offline: bucket(offlineMs, OFFLINE_BUCKETS_MS) }),
            ...(hiddenAtDrop !== undefined && { hidden_at_drop: String(hiddenAtDrop) }),
            ...(onlineAtDrop !== undefined && { online_at_drop: String(onlineAtDrop) }),
          },
          extra: { closeCode, attempts, offlineMs, hiddenAtDrop, onlineAtDrop },
        }),
      )
      .catch(() => undefined);
  },
  roomError({ matchId, roomId, code }: RoomError) {
    void ready
      .then((sdk) =>
        sdk?.client.captureEvent({
          level: "warning",
          message: "Match room reported an error",
          tags: { ...buildSentryTags({ category: "room_error", matchId, roomId }), error_code: String(code) },
        }),
      )
      .catch(() => undefined);
  },
  promptUnanswered({ matchId, roomId, kind, state, viewportWidth, viewportHeight }: UnansweredPrompt) {
    const reachable = state === UnansweredPromptState.VISIBLE.value || state === UnansweredPromptState.BOARD_VIEW.value;
    if (reachable && Math.random() >= REACHABLE_PROMPT_SAMPLE_RATE) {
      return;
    }
    void ready
      .then((sdk) =>
        sdk?.client.captureEvent({
          level: reachable ? "info" : "warning",
          message: "Match prompt left unanswered",
          tags: {
            ...buildSentryTags({ category: "prompt_unanswered", matchId, roomId }),
            prompt_state: state,
            prompt_kind: kind,
            routine_sample: String(reachable),
          },
          extra: { viewportWidth, viewportHeight },
        }),
      )
      .catch(() => undefined);
  },
  stateDecodeFailed({ matchId, roomId, error, messageKind, msSinceStateReset, stateResets }: StateDecodeFailure) {
    const mismatch = SCHEMA_MISMATCH.exec(error.message);
    void ready
      .then((sdk) =>
        sdk?.client.captureEvent({
          level: "warning",
          message: "Could not decode match state",
          tags: {
            ...buildSentryTags({ category: "state_decode_failed", matchId, roomId }),
            message_kind: messageKind,
            since_state_reset:
              msSinceStateReset === undefined ? "never" : bucket(msSinceStateReset, OFFLINE_BUCKETS_MS),
            ...(mismatch && { expected_type: mismatch[1], provided_type: mismatch[2], schema_field: mismatch[3] }),
          },
          extra: { msSinceStateReset, stateResets },
        }),
      )
      .catch(() => undefined);
  },
};
