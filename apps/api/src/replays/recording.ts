import type { ReplayDecks } from "@aegis/shared/replays/ReplayDeck";
import { getDeckFeaturedCardId } from "#api/accounts/getDeckFeaturedCardId";
import { buildSpectatorReplayFile } from "#api/replays/buildSpectatorReplayFile";
import { HiddenCardRecorder } from "#api/replays/HiddenCardRecorder";
import { $values, ArraySchema } from "@colyseus/schema";
import { randomUUID } from "node:crypto";
import { constants, zstdCompressSync, zstdDecompressSync } from "node:zlib";
import { copyWithoutSharedBacking } from "#api/replays/copyWithoutSharedBacking";
import { createReplayPatch } from "@aegis/shared/replays/createReplayPatch";
import { decodeReplayFrames } from "@aegis/shared/replays/decodeReplayFrames";
import type { EncodedReplayFrame } from "@aegis/shared/replays/EncodedReplayFrame";
import { CardInstance } from "@aegis/shared/schema/CardInstance";
import { SecurityCardView } from "@aegis/shared/schema/PlayerState";
import type { ReplayActionAnswer, ReplayActionPrompt, ReplayDecision } from "@aegis/shared/replays/ReplayDecision";
import {
  REPLAY_FORMAT_VERSION,
  MAX_REPLAY_EXPANDED_BYTES,
  MAX_REPLAY_FRAMES,
  type GameState,
  type MatchReplay,
  type ReplaySummary,
  type Seat,
  type SequencedServerEvent,
} from "@aegis/shared";

// Leave room for the file envelope and metadata in the expanded import budget.
const MAX_RECORDING_BYTES = MAX_REPLAY_EXPANDED_BYTES - 64 * 1024;
const FRAME_COMPRESSION = { params: { [constants.ZSTD_c_compressionLevel]: 1 } };

const PROMPT_KIND: Partial<Record<ReplayActionAnswer["type"], ReplayActionPrompt["kind"]>> = {
  declareBlock: "blockWindowOpened",
  declineBlock: "blockWindowOpened",
  respondCounter: "counterWindowOpened",
  respondAlliance: "alliancePrompt",
  respondEvade: "evadePrompt",
  respondBarrier: "barrierPrompt",
};

function isActionPrompt(event: SequencedServerEvent): event is SequencedServerEvent & ReplayActionPrompt {
  return Object.values(PROMPT_KIND).includes(event.kind as ReplayActionPrompt["kind"]);
}

const UNRECORDED_STATE_FIELDS = new Set(["pendingDecision", "combatWindow"]);
const UNRECORDED_PLAYER_ZONES = new Set(["deck", "eggDeck", "security"]);

type SchemaField = { index: number; name: string };

const schemaFieldsByConstructor = new WeakMap<object, readonly SchemaField[]>();

function replayDeckIcons(decks: ReplayDecks): [string | null, string | null] {
  return [
    decks[0] ? (getDeckFeaturedCardId(decks[0]) ?? null) : null,
    decks[1] ? (getDeckFeaturedCardId(decks[1]) ?? null) : null,
  ];
}

function schemaFieldsOf(schema: object): readonly SchemaField[] | undefined {
  const cached = schemaFieldsByConstructor.get(schema.constructor);
  if (cached !== undefined) return cached;
  const metadata = (schema.constructor as unknown as Record<symbol, Record<string, unknown> | undefined>)[
    Symbol.metadata
  ];
  if (metadata === undefined) return undefined;
  const fields: SchemaField[] = [];
  for (const key in metadata) {
    const field = metadata[key] as { name?: string; deprecated?: boolean } | number;
    if (typeof field === "object" && field.name !== undefined && !field.deprecated) {
      fields.push({ index: Number(key), name: field.name });
    }
  }
  schemaFieldsByConstructor.set(schema.constructor, fields);
  return fields;
}

type SchemaJson = Record<string, unknown>;
type JsonReader = (value: unknown) => unknown;
type FinishSchemaJson = (schema: object, json: SchemaJson) => void;
type RecordingReaders = { readHand: JsonReader; readPublic: JsonReader };

function valuesOf(schema: object): readonly unknown[] {
  return (schema as Record<symbol, unknown[]>)[$values]!;
}

function createUnchangedJsonReader(finish?: FinishSchemaJson): JsonReader {
  const lastArrays = new WeakMap<object, readonly unknown[]>();
  const lastSchemas = new WeakMap<object, { values: unknown[]; json: SchemaJson }>();

  function readArray(array: object): readonly unknown[] {
    const { items } = array as { items: readonly unknown[] };
    const json = items.map((item) => readJson(item));
    const last = lastArrays.get(array);
    if (last?.length === json.length && json.every((item, index) => item === last[index])) {
      return last;
    }
    lastArrays.set(array, json);
    return json;
  }

  function readSchema(schema: object, fields: readonly SchemaField[]): SchemaJson {
    const source = valuesOf(schema);
    const last = lastSchemas.get(schema);
    const values = last?.values ?? [];
    let changed = last === undefined;
    for (let position = 0; position < fields.length; position += 1) {
      const value = readJson(source[fields[position]!.index]);
      if (value !== values[position]) {
        changed = true;
      }
      values[position] = value;
    }
    if (last !== undefined && !changed) {
      return last.json;
    }
    const json: SchemaJson = {};
    for (const [position, { name }] of fields.entries()) {
      const value = values[position];
      if (value !== null && value !== undefined) {
        json[name] = value;
      }
    }
    finish?.(schema, json);
    lastSchemas.set(schema, { values, json });
    return json;
  }

  function readJson(value: unknown): unknown {
    if (value === null || typeof value !== "object") {
      return value;
    }
    if (value instanceof ArraySchema) {
      return readArray(value);
    }
    const fields = schemaFieldsOf(value);
    if (fields !== undefined) {
      return readSchema(value, fields);
    }
    const serializable = value as { toJSON?: () => unknown };
    return typeof serializable.toJSON === "function" ? serializable.toJSON() : value;
  }

  return readJson;
}

function redactFaceDownCard(schema: object, json: SchemaJson): void {
  if (json.faceUp) {
    return;
  }
  if (schema instanceof SecurityCardView) {
    Object.assign(json, { cardId: "", artId: "" });
  }
  if (schema instanceof CardInstance) {
    Object.assign(json, {
      cardId: "",
      artId: "",
      activatableEffectsJson: "",
      trashOriginCardId: "",
      digivolveRoutes: [],
      dnaDigivolveRoutes: [],
      appFusionRoutes: [],
    });
  }
}

function createRecordingReaders(): RecordingReaders {
  return { readHand: createUnchangedJsonReader(), readPublic: createUnchangedJsonReader(redactFaceDownCard) };
}

function schemaJson(schema: object, fieldJson: (name: string, value: unknown) => unknown): Record<string, unknown> {
  const fields = schemaFieldsOf(schema);
  if (fields === undefined) throw new Error("Replay recording expects a Colyseus schema");
  const json: Record<string, unknown> = {};
  const values = valuesOf(schema);
  for (const { index, name } of fields) {
    const value = values[index];
    if (value !== null && value !== undefined) json[name] = fieldJson(name, value);
  }
  return json;
}

function stateJsonWithoutHiddenZones(state: GameState, { readHand, readPublic }: RecordingReaders): GameState {
  return schemaJson(state, (name, value) => {
    if (UNRECORDED_STATE_FIELDS.has(name)) return undefined;
    if (name !== "players") return readPublic(value);
    return Array.from(value as GameState["players"], (player) =>
      schemaJson(player, (zone, cards) => {
        if (UNRECORDED_PLAYER_ZONES.has(zone)) return [];
        return zone === "hand" ? readHand(cards) : readPublic(cards);
      }),
    );
  }) as unknown as GameState;
}

export function recordingState(state: GameState, readers = createRecordingReaders()): GameState {
  const copy = stateJsonWithoutHiddenZones(state, readers);
  copy.roomCode = "";
  copy.spectatorCode = "";
  copy.pendingDecision = undefined;
  copy.combatWindow = undefined;
  copy.series = { ...copy.series, nextRoomId: "" } as GameState["series"];
  for (const player of copy.players) {
    player.sessionId = `replay-seat-${player.seat}`;
    player.manualInspectionJson = "[]";
  }
  return copy;
}

/** Only shared, broadcast events enter here. Resyncs and rejections are excluded by the room. */
export function recordingEvents(events: readonly SequencedServerEvent[]): SequencedServerEvent[] {
  return events
    .filter((event) => event.kind !== "finalReveal" && event.kind !== "actionRejected")
    .map((event) => structuredClone(event.kind === "counterWindowOpened" ? { ...event, eligibleCounters: [] } : event));
}

export interface ParticipantReplayFile {
  summary: ReplaySummary;
  json: string;
}

type SpectatorFileParams = {
  mode: ReplaySummary["mode"];
  hiddenIdentities: readonly boolean[];
  decks?: ReplayDecks;
  revealsHiddenCards?: boolean;
  finishedAt?: number;
};

export class ReplayRecording {
  readonly id = randomUUID();
  private compressedFrames: Uint8Array[] = [];
  private previousState?: GameState;
  private readers = createRecordingReaders();
  private readonly hiddenCards = [new HiddenCardRecorder(), new HiddenCardRecorder()] as const;
  private lastAtMs = 0;
  private answeredDecisions: ReplayDecision[] = [];
  private openPrompts = new Map<ReplayActionPrompt["kind"], ReplayActionPrompt>();
  private bytes = 0;
  private overflow = false;
  private ending?: { players: [string, string]; winnerSeat: number };
  private decompressedFrames?: WeakRef<{ frameCount: number; frames: string[] }>;

  constructor(readonly startedAt = Date.now()) {}

  recordDecision(decision: ReplayDecision): void {
    if (this.overflow || this.ending) return;
    this.answeredDecisions.push(structuredClone(decision));
  }

  recordAction(seat: Seat, answer: ReplayActionAnswer): void {
    const kind = PROMPT_KIND[answer.type];
    const prompt = kind && this.openPrompts.get(kind);
    if (kind) this.openPrompts.delete(kind);
    this.recordDecision({ seat, answer, ...(prompt ? { prompt } : {}) });
  }

  /** Captures at the closed rules batch, after mutations, with no dependency on patch ticks. */
  capture(state: GameState, events: readonly SequencedServerEvent[], now = Date.now()): void {
    if (this.overflow || this.ending) return;
    const atMs = Math.max(this.lastAtMs, now - this.startedAt);
    const recorded = recordingState(state, this.readers);
    const decisions = this.answeredDecisions;
    this.answeredDecisions = [];
    const visibleEvents = recordingEvents(events);
    for (const event of visibleEvents) if (isActionPrompt(event)) this.openPrompts.set(event.kind, event);
    const frame = Buffer.from(JSON.stringify(this.encodedFrame(atMs, recorded, visibleEvents, decisions)));
    this.bytes += frame.length + this.captureHiddenCards(state);
    if (this.bytes > MAX_RECORDING_BYTES || this.compressedFrames.length >= MAX_REPLAY_FRAMES) {
      this.compressedFrames = [];
      this.previousState = undefined;
      this.readers = createRecordingReaders();
      this.overflow = true;
      return;
    }
    this.compressedFrames.push(copyWithoutSharedBacking(zstdCompressSync(frame, FRAME_COMPRESSION)));
    this.previousState = recorded;
    this.lastAtMs = atMs;
    if (!state.gameOver) return;
    this.previousState = undefined;
    this.readers = createRecordingReaders();
    this.ending = {
      players: [recorded.players[0]!.displayName, recorded.players[1]!.displayName],
      winnerSeat: recorded.winnerSeat,
    };
  }

  private captureHiddenCards(state: GameState): number {
    const frame = this.compressedFrames.length;
    return Array.from(state.players).reduce(
      (bytes, player) => bytes + this.hiddenCards[player.seat]!.capture({ player, frame }),
      0,
    );
  }

  private getHiddenCards(): NonNullable<MatchReplay["hiddenCards"]> {
    const [first, second] = this.hiddenCards;
    return [first.toHiddenCards(), second.toHiddenCards()];
  }

  private encodedFrame(
    atMs: number,
    state: GameState,
    events: SequencedServerEvent[],
    decisions: ReplayDecision[],
  ): EncodedReplayFrame {
    const answered = decisions.length > 0 ? { decisions } : {};
    if (this.previousState === undefined) return { atMs, events, ...answered, state };
    const patch = createReplayPatch(this.previousState, state);
    return patch === undefined ? { atMs, events, ...answered } : { atMs, events, ...answered, patch };
  }

  complete(mode: ReplaySummary["mode"], finishedAt = Date.now()): MatchReplay | undefined {
    const summary = this.summary(mode, finishedAt);
    if (!summary) return undefined;
    return {
      ...summary,
      version: REPLAY_FORMAT_VERSION,
      frames: decodeReplayFrames(this.serializedFrames().map((frame) => JSON.parse(frame) as unknown)),
      viewerSeat: 0,
      visibleHandSeats: [],
      format: "aegis-replay",
    };
  }

  participantFile(
    mode: ReplaySummary["mode"],
    seat: Seat,
    finishedAt = Date.now(),
    decks?: ReplayDecks,
    revealsHiddenCards = false,
  ): ParticipantReplayFile | undefined {
    const summary = this.summary(mode, finishedAt);
    if (!summary) return undefined;
    if (decks) {
      summary.deckIcons = replayDeckIcons(decks);
    }
    const envelope = JSON.stringify({
      ...summary,
      ...(decks ? { decks } : {}),
      ...(revealsHiddenCards && decks?.every(Boolean) ? { hiddenCards: this.getHiddenCards() } : {}),
      version: REPLAY_FORMAT_VERSION,
      viewerSeat: seat,
      visibleHandSeats: [0, 1],
      format: "aegis-replay",
    });
    return { summary, json: `{"frames":[${this.serializedFrames().join(",")}],${envelope.slice(1)}` };
  }

  spectatorFile({
    mode,
    hiddenIdentities,
    decks,
    revealsHiddenCards = false,
    finishedAt = Date.now(),
  }: SpectatorFileParams): ParticipantReplayFile | undefined {
    const replay = this.complete(mode, finishedAt);
    if (replay && decks) {
      replay.decks = decks;
      replay.deckIcons = replayDeckIcons(decks);
      if (revealsHiddenCards) {
        replay.hiddenCards = this.getHiddenCards();
      }
    }
    return replay
      ? buildSpectatorReplayFile({ replay, hiddenIdentities, sharedDeckSeats: decks?.map(Boolean) })
      : undefined;
  }

  get exceededLimit(): boolean {
    return this.overflow;
  }

  get frameCount(): number {
    return this.compressedFrames.length;
  }

  private serializedFrames(): string[] {
    const cached = this.decompressedFrames?.deref();
    if (cached !== undefined && cached.frameCount === this.compressedFrames.length) return cached.frames;
    const frames = this.compressedFrames.map((compressed) => zstdDecompressSync(compressed).toString());
    this.decompressedFrames = new WeakRef({ frameCount: frames.length, frames });
    return frames;
  }

  private summary(mode: ReplaySummary["mode"], finishedAt: number): ReplaySummary | undefined {
    if (!this.ending) return undefined;
    return {
      id: this.id,
      players: this.ending.players,
      mode,
      startedAt: this.startedAt,
      finishedAt: Math.max(this.startedAt, finishedAt),
      winnerSeat: this.ending.winnerSeat,
      frameCount: this.compressedFrames.length,
    };
  }
}

/** Completed participant replays expose both recorded hands, never live-game hidden state. */
export function projectReplay(replay: MatchReplay, seat: Seat): MatchReplay {
  if (!replay.frames.at(-1)?.state.gameOver) throw new Error("Only completed games can expose replay hands");
  replay.visibleHandSeats = [0, 1];
  replay.viewerSeat = seat;
  return replay;
}
