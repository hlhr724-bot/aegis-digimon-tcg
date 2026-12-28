import type { CustomCardsRoute } from "@/customCards/navigation/CustomCardsRoute";

const LAB_PATH = "/collection/lab";

function getSetPath(setId: string): string {
  return `${LAB_PATH}/sets/${encodeURIComponent(setId)}`;
}

export function getCustomCardsPath(route: CustomCardsRoute): string {
  switch (route.kind) {
    case "browse":
      return LAB_PATH;
    case "mine":
      return `${LAB_PATH}/mine`;
    case "set":
      return getSetPath(route.setId);
    case "workspace":
      return `${getSetPath(route.setId)}/edit`;
    case "card":
      return `${getSetPath(route.setId)}/cards/${route.cardNumber ?? "new"}`;
    case "showcaseDeck":
      return `${getSetPath(route.setId)}/decks/${route.deckId === undefined ? "new" : encodeURIComponent(route.deckId)}`;
    case "deck":
      return `/decks/custom/${encodeURIComponent(route.deckId)}`;
    case "newDeck":
      return `/decks/custom/new/${encodeURIComponent(route.setId)}`;
    case "play":
      return route.roomCode ? `/play/custom/rooms/${encodeURIComponent(route.roomCode)}` : "/play/custom";
  }
}
