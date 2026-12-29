import { CUSTOM_QUEUE_ANY } from "@aegis/shared/customCards/customQueueAny";
import { ROOM_TYPE_CUSTOM } from "@aegis/shared/protocol/messages";
import type { CustomCardsUser } from "#api/customCards/startCustomCardsServer.fixture";
import { seedWithCustomOpeningHands, type CustomRoomsServer } from "#api/rooms/customMatch/startCustomRooms.fixture";

type Params = { rooms: CustomRoomsServer; effects?: unknown[]; guestEffects?: unknown[] };

export async function openMatchedTable({ rooms, effects, guestEffects = effects }: Params) {
  const author = await rooms.cards.createUser("First author");
  const other = await rooms.cards.createUser("Second author");
  const first = await rooms.createSet({ user: author, effects });
  const second = await rooms.createSet({ user: other, effects: guestEffects });
  type PlayParams = { set: typeof first; user: CustomCardsUser };
  const play = ({ set: { customBuild, deck }, user }: PlayParams) =>
    rooms.join({
      roomType: ROOM_TYPE_CUSTOM,
      user,
      options: { customBuild, deck, customQueue: CUSTOM_QUEUE_ANY, seed: seedWithCustomOpeningHands },
    });
  const players = [await play({ set: first, user: author }), await play({ set: second, user: other })] as const;
  return { sets: [first, second] as const, users: [author, other] as const, players, room: players[0].room };
}
