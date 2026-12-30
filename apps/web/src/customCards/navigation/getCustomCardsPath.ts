import type { CustomCardsRoute, CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";

const CUSTOM_PATH = "/community/custom";
const PLAY_PATH = "/play/custom";

function getSetPath(setId: string): string {
  return `${CUSTOM_PATH}/sets/${encodeURIComponent(setId)}`;
}

function getPlayPath({ setId, build, deckId, isShowcase, mode, roomCode }: CustomPlayTarget): string {
  if (roomCode) {
    return `${PLAY_PATH}/rooms/${encodeURIComponent(roomCode)}`;
  }
  if (setId === undefined) {
    return PLAY_PATH;
  }
  const version = build === undefined ? "" : `/${build}`;
  const deck = deckId === undefined ? "" : `/${isShowcase ? "showcase" : "decks"}/${encodeURIComponent(deckId)}`;
  const playMode = mode === undefined ? "" : `/${mode}`;
  return `${PLAY_PATH}/sets/${encodeURIComponent(setId)}${version}${deck}${playMode}`;
}

export function getCustomCardsPath(route: CustomCardsRoute): string {
  switch (route.kind) {
    case "browse":
      return CUSTOM_PATH;
    case "lab":
      return `${CUSTOM_PATH}/lab`;
    case "set":
      return getSetPath(route.setId);
    case "workspace":
      return `${getSetPath(route.setId)}/edit`;
    case "card":
      return `${getSetPath(route.setId)}/cards/${route.cardNumber ?? "new"}`;
    case "showcaseDeck":
      return `${getSetPath(route.setId)}/decks/${route.deckId === undefined ? "new" : encodeURIComponent(route.deckId)}`;
    case "deck":
    case "newDeck": {
      const target =
        route.kind === "deck" ? encodeURIComponent(route.deckId) : "new/" + encodeURIComponent(route.setId);
      const version = route.build === undefined ? "" : "/" + route.build;
      const invite = route.room ? "/rooms/" + encodeURIComponent(route.room.code) + "/" + route.room.mode : "";
      return "/decks/custom/" + target + version + invite;
    }
    case "play":
      return getPlayPath(route);
  }
}
