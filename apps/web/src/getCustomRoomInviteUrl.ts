import { getCustomCardsPath } from "@/customCards/navigation/getCustomCardsPath";

type Params = { roomCode: string; origin?: string };

export function getCustomRoomInviteUrl({ roomCode, origin = window.location.origin }: Params): string {
  return `${origin}${getCustomCardsPath({ kind: "play", roomCode: roomCode.toUpperCase() })}`;
}
