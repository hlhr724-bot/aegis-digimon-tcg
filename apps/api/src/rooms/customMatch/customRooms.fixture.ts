import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { Protocol, Server } from "colyseus";
import { vi } from "vitest";
import { formatCustomCardId } from "@aegis/shared/customCards/formatCustomCardId";
import { CUSTOM_QUEUE_ANY } from "@aegis/shared/customCards/customQueueAny";
import type { Intent } from "@aegis/shared/protocol/intents";
import { ROOM_TYPE_CUSTOM } from "@aegis/shared/protocol/messages";
import { createGameTransport } from "#api/connections/createGameTransport";
import { startCustomCardsServer, type CustomCardsUser } from "#api/customCards/customCardsServer.fixture";
import type { GameEngine } from "#api/engine/GameEngine";
import { RED_DECK } from "#api/engine/testDecks";
import { ReplayLibrary } from "#api/replays/ReplayLibrary";
import { AegisRoom, roomRegistry } from "#api/rooms/AegisRoom";
import { defineAegisRooms } from "#api/rooms/defineAegisRooms";
import { installQuickMatchPreference } from "#api/rooms/installQuickMatchPreference";
import { installPrivateRoomRoutes } from "#api/rooms/privateRoomRoutes";
import { installSpectatorRoutes } from "#api/rooms/spectatorRoutes";

type Options = Record<string, unknown>;
type ReserveParams = { roomType: string; method?: string; user?: CustomCardsUser; options?: Options };
type Reservation = { roomId: string; processId: string; sessionId: string };
type MatchedTable = { effects?: unknown[]; guestEffects?: unknown[] };
type SetParams = { user: CustomCardsUser; effects?: unknown[]; kind?: string };

export type CustomRoomsServer = Awaited<ReturnType<typeof startCustomRooms>>;
export type RoomPlayer = Reservation & { room: AegisRoom; close: () => void };

export const seedWithCustomOpeningHands = 10;
export const drawOnPlay = { trigger: "OnPlay", actions: [{ kind: "Draw", controller: "mine", amount: 1 }] };

export async function startCustomRooms() {
  const cards = await startCustomCardsServer();
  const accounts = vi.spyOn(AegisRoom.prototype as unknown as { accounts: () => unknown }, "accounts");
  accounts.mockReturnValue(cards.accounts);
  const replays = new ReplayLibrary(cards.accounts);
  const http = createServer();
  const server = new Server({ transport: createGameTransport({ server: http }), gracefullyShutdown: false });
  defineAegisRooms(server);
  await server.listen(0, "127.0.0.1");
  const restorePreference = installQuickMatchPreference({ accounts: cards.accounts, canCreate: () => true });
  const app = express();
  app.use(express.json());
  installPrivateRoomRoutes(app);
  installSpectatorRoutes(app);
  const routes = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => routes.once("listening", resolve));
  const gameUrl = `127.0.0.1:${(http.address() as AddressInfo).port}`;
  const routesUrl = `http://127.0.0.1:${(routes.address() as AddressInfo).port}`;
  const sockets: WebSocket[] = [];

  async function reserve({ roomType, method = "joinOrCreate", user, options }: ReserveParams): Promise<Reservation> {
    const authTicket = user && (await cards.accounts.createRoomTicket(user.id));
    const response = await postJson(`http://${gameUrl}/matchmake/${method}/${roomType}`, {
      authTicket,
      displayName: `Guest ${sockets.length}`,
      deck: RED_DECK,
      ...options,
    });
    const body = (await response.json()) as Reservation & { error?: string; message?: string };
    if (!response.ok || !body.roomId) {
      throw new Error(body.error ?? body.message ?? JSON.stringify(body));
    }
    return body;
  }

  async function connect(reservation: Reservation): Promise<RoomPlayer> {
    const { roomId, processId, sessionId } = reservation;
    const socket = new WebSocket(`ws://${gameUrl}/${processId}/${roomId}?sessionId=${sessionId}`);
    sockets.push(socket);
    socket.binaryType = "arraybuffer";
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener("error", () => reject(new Error("socket failed")), { once: true });
      socket.addEventListener("close", ({ reason }) => reject(new Error(reason || "socket closed")), { once: true });
      socket.addEventListener("message", ({ data }) => {
        const bytes = new Uint8Array(data as ArrayBuffer);
        if (bytes[0] === Protocol.ERROR) {
          reject(new Error(new TextDecoder().decode(bytes)));
        }
        if (bytes[0] === Protocol.JOIN_ROOM) {
          socket.send(new Uint8Array([Protocol.JOIN_ROOM]));
          resolve();
        }
      });
    });
    const room = roomRegistry.get(roomId)!;
    Object.assign(room, { replays: () => replays });
    await vi.waitFor(() => {
      if (!room.clients.some((client) => client.sessionId === sessionId)) {
        throw new Error("the client is not in the room yet");
      }
    });
    return { ...reservation, room, close: () => socket.close() };
  }

  async function join(params: ReserveParams): Promise<RoomPlayer> {
    return connect(await reserve(params));
  }

  async function createSet({ user, effects = [drawOnPlay], kind = "published" }: SetParams) {
    const { setId } = await cards.createSet({ user });
    await cards.addCard({
      user,
      setId,
      facts: { name: "Tidemon", kind: "Digimon", colors: ["Red"], level: 3, playCost: 1, dp: 3000, ...emptyFacts },
      script: effects.length === 0 ? null : JSON.stringify({ effects }),
    });
    const { build } = await cards.publish({ user, setId, kind });
    const cardId = formatCustomCardId({ setId, build, cardNumber: 1 });
    return { setId, build, cardId, customBuild: `${setId}:${build}`, deck: createCustomDeck(cardId) };
  }

  async function close(): Promise<void> {
    restorePreference();
    for (const socket of sockets) {
      socket.close();
    }
    await server.gracefullyShutdown(false);
    await new Promise((resolve) => routes.close(resolve));
    accounts.mockRestore();
    await cards.close();
  }

  return {
    cards,
    reserve,
    connect,
    join,
    createSet,
    post: (path: string, body: unknown) => postJson(`${routesUrl}${path}`, body),
    close,
  };
}

const emptyFacts = { evoCosts: [], attributes: [], types: [], effectText: "[On Play] Draw 1 card." };

export function createCustomDeck(cardId: string) {
  return {
    mainDeck: [...Array.from({ length: 4 }, () => cardId), ...RED_DECK.mainDeck.slice(4)],
    eggDeck: [...RED_DECK.eggDeck],
  };
}

export async function openMatchedTable(
  rooms: CustomRoomsServer,
  { effects, guestEffects = effects }: MatchedTable = {},
) {
  const author = await rooms.cards.createUser("First author");
  const other = await rooms.cards.createUser("Second author");
  const first = await rooms.createSet({ user: author, effects });
  const second = await rooms.createSet({ user: other, effects: guestEffects });
  const play = ({ customBuild, deck }: typeof first, user: CustomCardsUser) =>
    rooms.join({
      roomType: ROOM_TYPE_CUSTOM,
      user,
      options: { customBuild, deck, customQueue: CUSTOM_QUEUE_ANY, seed: seedWithCustomOpeningHands },
    });
  const players = [await play(first, author), await play(second, other)] as const;
  return { sets: [first, second] as const, users: [author, other] as const, players, room: players[0].room };
}

export function getRoomEngine(room: AegisRoom): GameEngine {
  return Reflect.get(room, "engine") as GameEngine;
}

export function sendIntent({ room, sessionId }: RoomPlayer, intent: Intent): void {
  const client = room.clients.find((entry) => entry.sessionId === sessionId);
  Reflect.get(room, "handleIntent").call(room, client, intent);
}

function postJson(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
