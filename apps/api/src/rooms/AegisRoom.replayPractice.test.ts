import { Decoder, Encoder } from "@colyseus/schema";
import type { Client } from "colyseus";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DECISION_CHANNEL, EVENT_CHANNEL, type Seat } from "@aegis/shared";
import type { ReplayPosition, ReplayPositionSeat } from "@aegis/shared/replays/practice/ReplayPosition";
import { CombatWindow, GameState, PendingDecision } from "@aegis/shared/schema/GameState";
import { BLUE_DECK, RED_DECK } from "#api/engine/testDecks";
import { AegisRoom, MATCH_INACTIVITY_LIMIT_MS } from "#api/rooms/AegisRoom";
import { consumePrivateSealedRoomGrant } from "#api/rooms/sealed/consumePrivateSealedRoomGrant";
import { getStoryScenario } from "#api/story/getStoryScenario";
import { getStorySeatDeck } from "#api/story/getStorySeatDeck";

vi.mock("#api/rooms/sealed/consumePrivateSealedRoomGrant", () => ({
  consumePrivateSealedRoomGrant: vi.fn<() => Promise<{ code: string; gameId: string } | null>>(),
}));

const rooms: AegisRoom[] = [];
const encoders = new WeakMap<AegisRoom, Encoder>();

afterEach(() => {
  for (const room of rooms.splice(0)) {
    room.onDispose();
    room.clock.stop();
  }
});

function seatFrom(deck: { mainDeck: string[]; eggDeck: string[] }, name: string): ReplayPositionSeat {
  const [top, under, ...rest] = deck.mainDeck;
  return {
    name,
    hand: rest.slice(0, 4),
    security: rest.slice(4, 8),
    deck: rest.slice(8),
    eggDeck: deck.eggDeck,
    trash: [],
    delayZone: [],
    battleArea: [{ card: top!, under: [under!], linked: [], suspended: true }],
    breeding: null,
  };
}

function practicePosition(): ReplayPosition {
  const fixture = getStoryScenario("fi17")!;
  return {
    turnSeat: 0,
    turnCount: 6,
    firstPlayersFirstTurn: false,
    memory: 2,
    seats: [
      seatFrom(getStorySeatDeck({ fixture, seat: 0 }), "Me"),
      seatFrom(getStorySeatDeck({ fixture, seat: 1 }), "Rival"),
    ],
  };
}

const accounts = {
  ensureReady: vi.fn<() => Promise<void>>(async () => {}),
  pool: { query: vi.fn<() => Promise<void>>(async () => {}) },
  recordRecentMatch: vi.fn<() => Promise<void>>(async () => {}),
  recordMatch: vi.fn<() => Promise<void>>(async () => {}),
  consumeRoomTicket: vi.fn<() => Promise<undefined>>(async () => undefined),
};

class PracticeTestRoom extends AegisRoom {
  protected override accounts() {
    return accounts as unknown as ReturnType<AegisRoom["accounts"]>;
  }
}

function newRoom(): AegisRoom {
  const room = new PracticeTestRoom();
  rooms.push(room);
  room.lock = vi.fn<typeof room.lock>(async () => {});
  room.unlock = vi.fn<typeof room.unlock>(async () => {});
  room.setMatchmaking = vi.fn<typeof room.setMatchmaking>(async () => {});
  room.setPrivate = vi.fn<typeof room.setPrivate>(async () => {});
  room.broadcast = vi.fn<() => boolean>(() => true) as AegisRoom["broadcast"];
  return room;
}

function createRoom(replayPractice: unknown, options: Record<string, unknown> = {}) {
  const room = newRoom();
  room.onCreate({ botRoom: true, replayPractice, seed: 1265452487, ...options });
  encoders.set(room, new Encoder(room.state));
  return room;
}

function join(room: AegisRoom, sessionId: string, deck = { mainDeck: [] as string[], eggDeck: [] as string[] }) {
  const client = { sessionId, send: vi.fn<Client["send"]>() } as unknown as Client;
  room.clients.push(client);
  room.onJoin(client, { displayName: sessionId, deck, ranked: true });
  return client;
}

function sendMessage(room: AegisRoom, client: Client, type: string, payload: unknown): void {
  const handlers = (
    room as unknown as { onMessageEvents: { events: Record<string, ((...args: unknown[]) => void)[]> } }
  ).onMessageEvents.events;
  for (const handler of handlers["*"] ?? []) {
    handler(client, type, payload);
  }
}

function appliedIntents(room: AegisRoom) {
  return vi.spyOn(
    room as unknown as { applyLoggedIntent: (seat: Seat, intent: unknown) => unknown },
    "applyLoggedIntent",
  );
}

function handSeenBy(room: AegisRoom, client: Client, seat: Seat): string[] {
  const encoder = encoders.get(room)!;
  const decoder = new Decoder(new GameState());
  const iterator = { offset: 0 };
  encoder.encodeAll(iterator);
  decoder.decode(encoder.encodeAllView(client.view!, iterator.offset, iterator));
  return Array.from(decoder.state.players[seat]?.hand ?? [], (card) => card.cardId);
}

const refusedSeat = expect.objectContaining({
  kind: "actionRejected",
  intent: "surrender",
  reason: "malformed-intent",
});

it("starts practice when a Digi-Egg without a level is in the breeding area", () => {
  const position = practicePosition();
  position.seats[0].eggDeck = [];
  position.seats[0].breeding = { card: "BT13-007", under: ["BT13-007"], linked: [], suspended: false };
  const room = createRoom(position);
  join(room, "human");

  expect(room.addBot()).toBe(true);
  expect(room.state.players[0]!.breeding?.topCard.cardId).toBe("BT13-007");
});

it("starts a bot match from a replay position with the player's board", () => {
  const position = practicePosition();
  const room = createRoom(position);
  join(room, "human");

  expect(room.addBot()).toBe(true);
  const player = room.state.players[0]!;
  const permanent = player.battleArea[0]!;
  expect(permanent.topCard.cardId).toBe(position.seats[0].battleArea[0]!.card);
  expect(permanent.stack.map((card) => card.cardId)).toEqual(position.seats[0].battleArea[0]!.under);
  expect(player.securityCount).toBe(4);
  expect(room.state.players[1]!.displayName).toBe("Rival");
});

it.each([
  ["a malformed position", { turnSeat: 3 }],
  [
    "an unknown card",
    {
      ...practicePosition(),
      seats: [{ ...practicePosition().seats[0], hand: ["NOPE-001"] }, practicePosition().seats[1]],
    },
  ],
])("refuses %s", (_label, position) => {
  expect(() => createRoom(position)).toThrow("Invalid replay practice room");
});

it("opens as unlimited and admits the client that sends its lobby format", async () => {
  const lobbyFormat = { format: "standard", unlimited: false } as const;
  const room = createRoom(practicePosition(), lobbyFormat);
  const client = { sessionId: "human", send: vi.fn<Client["send"]>() } as unknown as Client;

  expect(room.state.format).toBe("unlimited");
  expect(room.state.unlimited).toBe(true);
  expect(await room.onAuth(client, { displayName: "human", deck: { mainDeck: [], eggDeck: [] }, ...lobbyFormat })).toBe(
    true,
  );
});

describe("one player controlling both seats", () => {
  function startBothSeats() {
    const room = createRoom(practicePosition(), { controlsBothSeats: true });
    const human = join(room, "human");
    Reflect.get(room, "accountByClient").set("human", "account-1");
    expect(room.addBot()).toBe(true);
    return { room, human };
  }

  it("seats no bot and shows both hands to the one session", () => {
    const { room, human } = startBothSeats();

    expect(Reflect.get(room, "bots")).toEqual([undefined, undefined]);
    expect(room.state.controlsBothSeats).toBe(true);
    expect(room.state.players[1]!.displayName).toBe("Rival");
    expect(room.state.players[1]!.sessionId).not.toBe(human.sessionId);
    expect(handSeenBy(room, human, 0)).toEqual(practicePosition().seats[0].hand);
    expect(handSeenBy(room, human, 1)).toEqual(practicePosition().seats[1].hand);
  });

  it("keeps the opponent's hand hidden when the bot plays the other seat", () => {
    const room = createRoom(practicePosition());
    const human = join(room, "human");
    expect(room.addBot()).toBe(true);

    expect(room.state.controlsBothSeats).toBe(false);
    expect(handSeenBy(room, human, 0)).toEqual(practicePosition().seats[0].hand);
    expect(handSeenBy(room, human, 1)).toEqual([]);
  });

  it("accepts intents for either seat from the one session", () => {
    const { room, human } = startBothSeats();
    const applied = appliedIntents(room);

    sendMessage(room, human, "showNothingToDoPrompts", { show: true, actingSeat: 1 });
    sendMessage(room, human, "showNothingToDoPrompts", { show: true, actingSeat: 0 });
    expect(applied.mock.calls.map(([seat]) => seat)).toEqual([1, 0]);

    sendMessage(room, human, "surrender", { actingSeat: 1 });
    expect(room.state.gameOver).toBe(true);
    expect(room.state.winnerSeat).toBe(0);
    expect(human.send).not.toHaveBeenCalledWith(EVENT_CHANNEL, refusedSeat);
  });

  it("refuses a seat that does not exist", () => {
    const { room, human } = startBothSeats();
    const applied = appliedIntents(room);

    sendMessage(room, human, "surrender", { actingSeat: 2 });

    expect(applied).not.toHaveBeenCalled();
    expect(room.state.gameOver).toBe(false);
    expect(human.send).toHaveBeenCalledWith(EVENT_CHANNEL, refusedSeat);
  });

  it("asks the one session for the second seat's decisions", () => {
    const { room, human } = startBothSeats();
    const request = { decisionId: "second-seat-decision", kind: "optional", seat: 1, promptText: "" };
    room.state.pendingDecision = Object.assign(new PendingDecision(), request);

    Reflect.get(room, "requestDecision").call(room, 1, request);

    expect(human.send).toHaveBeenCalledWith(DECISION_CHANNEL, expect.objectContaining(request));
  });

  it("records no history, stats or rating when the practice ends", async () => {
    const { room, human } = startBothSeats();

    sendMessage(room, human, "surrender", { actingSeat: 0 });
    await new Promise<void>((resolve) => setImmediate(resolve));

    expect(room.state.gameOver).toBe(true);
    expect(accounts.recordRecentMatch).not.toHaveBeenCalled();
    expect(accounts.recordMatch).not.toHaveBeenCalled();
  });

  it("runs without a match timer or a response timeout", () => {
    const { room } = startBothSeats();
    room.state.combatWindow = Object.assign(new CombatWindow(), { kind: "block", seat: 1 });
    Reflect.get(room, "syncCombatWindowTimeout").call(room);

    expect(room.state.matchTimer).toBe(false);
    expect(room.state.gameOver).toBe(false);
    expect(Reflect.get(room, "combatWindowTimeout")).toBeUndefined();
  });

  it("ends an idle practice at the inactivity limit", () => {
    const { room } = startBothSeats();
    Reflect.set(room, "lastPlayerActionAt", Date.now() - MATCH_INACTIVITY_LIMIT_MS - 1);
    Reflect.get(room, "enforceMatchLimits").call(room);

    expect(room.state.gameOver).toBe(true);
  });

  const otherRoomKinds: [string, Record<string, unknown>][] = [
    ["a public casual room", {}],
    ["a private room", { private: true }],
    ["a ranked room", { rankedRoom: true }],
    ["a tournament room", { tournamentRoom: true }],
    ["a bot match", { botRoom: true }],
    ["a story battle", { botRoom: true, betaBattleRoom: true, storyBattleId: "dw1-009" }],
  ];

  it.each(otherRoomKinds)("refuses to open %s that controls both seats", (_label, options) => {
    expect(() => newRoom().onCreate({ seed: 1, ...options, controlsBothSeats: true })).toThrow(
      "Invalid replay practice room",
    );
  });

  it.each(otherRoomKinds.filter(([label]) => label !== "a bot match"))(
    "refuses to open %s that controls both seats from a replay position",
    (_label, options) => {
      expect(() =>
        newRoom().onCreate({ seed: 1, ...options, replayPractice: practicePosition(), controlsBothSeats: true }),
      ).toThrow("Invalid replay practice room");
    },
  );

  it("opens a sealed room without two-seat control", async () => {
    vi.mocked(consumePrivateSealedRoomGrant).mockResolvedValueOnce({ code: "SEALED", gameId: "sealed-game" });
    const room = newRoom();

    await room.onCreate({
      privateSealedRoom: true,
      privateSealedCapability: "a".repeat(64),
      replayPractice: practicePosition(),
      controlsBothSeats: true,
    });

    expect(room.state.controlsBothSeats).toBe(false);
  });

  it.each([
    ["a public casual room", {}],
    ["a private room", { private: true }],
    ["a ranked room", { rankedRoom: true }],
    ["a tournament room", { tournamentRoom: true }],
  ])("refuses an intent for the other seat in %s", (_label, options) => {
    const room = newRoom();
    void room.onCreate({ seed: 1, ...options });
    const clients = [join(room, "seat-0", RED_DECK), join(room, "seat-1", BLUE_DECK)];
    const applied = appliedIntents(room);

    sendMessage(room, clients[0]!, "surrender", { actingSeat: 1 });
    sendMessage(room, clients[1]!, "surrender", { actingSeat: 0 });

    expect(applied).not.toHaveBeenCalled();
    expect(room.state.gameOver).toBe(false);
    expect(clients[0]!.send).toHaveBeenCalledWith(EVENT_CHANNEL, refusedSeat);
    expect(clients[1]!.send).toHaveBeenCalledWith(EVENT_CHANNEL, refusedSeat);

    sendMessage(room, clients[0]!, "surrender", { actingSeat: 0 });
    expect(applied).toHaveBeenCalledWith(0, { type: "surrender" });
  });

  it.each([
    ["a bot match", () => newRoom().onCreate({ seed: 1, botRoom: true }), RED_DECK],
    [
      "a story battle",
      () => newRoom().onCreate({ seed: 1, botRoom: true, betaBattleRoom: true, storyBattleId: "dw1-009" }),
      undefined,
    ],
    ["a replay practice against the bot", () => createRoom(practicePosition()), undefined],
  ])("refuses an intent for the bot's seat in %s", (_label, open, deck) => {
    open();
    const room = rooms.at(-1)!;
    const human = join(room, "human", deck);
    expect(room.addBot()).toBe(true);
    const applied = appliedIntents(room);

    sendMessage(room, human, "surrender", { actingSeat: 1 });

    expect(applied).not.toHaveBeenCalled();
    expect(room.state.gameOver).toBe(false);
    expect(human.send).toHaveBeenCalledWith(EVENT_CHANNEL, refusedSeat);
  });
});

describe("a friend playing the other seat", () => {
  const friendRoom = { botRoom: false, private: true, matchTimer: true, bestOf: 3 };

  function seatBoth() {
    const position = practicePosition();
    const room = createRoom(position, friendRoom);
    const host = join(room, "host");
    const friend = join(room, "friend");
    return { room, host, friend, position };
  }

  it("starts the position when both players are ready, each on their own side", () => {
    const { room, host, friend, position } = seatBoth();
    sendMessage(room, host, "ready", {});
    expect(Reflect.get(room, "matchStartRequested")).toBe(false);

    sendMessage(room, friend, "ready", {});

    expect(room.state.players[0]!.displayName).toBe("host");
    expect(room.state.players[1]!.displayName).toBe("friend");
    expect(room.state.players[0]!.battleArea[0]!.topCard.cardId).toBe(position.seats[0].battleArea[0]!.card);
    expect(room.state.players[1]!.battleArea[0]!.topCard.cardId).toBe(position.seats[1].battleArea[0]!.card);
    expect(room.state.turnSeat).toBe(position.turnSeat);
    expect(handSeenBy(room, host, 0)).toEqual(position.seats[0].hand);
    expect(handSeenBy(room, host, 1)).toEqual([]);
    expect(handSeenBy(room, friend, 1)).toEqual(position.seats[1].hand);
    expect(handSeenBy(room, friend, 0)).toEqual([]);
  });

  it("lets each player act only for their own seat", () => {
    const { room, host, friend } = seatBoth();
    sendMessage(room, host, "ready", {});
    sendMessage(room, friend, "ready", {});
    const applied = appliedIntents(room);

    sendMessage(room, friend, "surrender", { actingSeat: 0 });
    expect(applied).not.toHaveBeenCalled();
    expect(room.state.gameOver).toBe(false);

    sendMessage(room, friend, "surrender", {});
    expect(room.state.gameOver).toBe(true);
    expect(room.state.winnerSeat).toBe(0);
  });

  it("runs as a single untimed game that records no result", async () => {
    const { room, host, friend } = seatBoth();
    Reflect.get(room, "accountByClient").set("host", "account-1").set("friend", "account-2");
    sendMessage(room, host, "ready", {});
    sendMessage(room, friend, "ready", {});

    expect(room.state.matchTimer).toBe(false);
    expect(room.state.controlsBothSeats).toBe(false);
    expect(Reflect.get(room, "rematchOffer")).toBeUndefined();
    expect(Reflect.get(room, "casualSeries")).toBeUndefined();

    sendMessage(room, host, "surrender", {});
    await new Promise<void>((resolve) => setImmediate(resolve));

    expect(room.state.gameOver).toBe(true);
    expect(accounts.recordRecentMatch).not.toHaveBeenCalled();
    expect(accounts.recordMatch).not.toHaveBeenCalled();
  });

  it("seats no bot in the friend's place", () => {
    const room = createRoom(practicePosition(), friendRoom);
    join(room, "host");

    expect(room.addBot()).toBe(false);
    expect(Reflect.get(room, "matchStartRequested")).toBe(false);
  });

  it.each([
    ["a bot room that is also private", { private: true }],
    ["a public room", { botRoom: false }],
    ["a manual room", { ...friendRoom, manualRoom: true }],
    ["one player on both seats of a private room", { ...friendRoom, controlsBothSeats: true }],
  ])("refuses %s", (_label, options) => {
    expect(() => createRoom(practicePosition(), options)).toThrow("Invalid replay practice room");
  });
});
