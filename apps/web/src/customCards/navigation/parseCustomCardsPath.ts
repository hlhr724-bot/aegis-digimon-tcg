import { isCustomBuildNumber } from "@aegis/shared/customCards/isCustomBuildNumber";
import { isCustomCardNumber } from "@aegis/shared/customCards/isCustomCardNumber";
import { isCustomSetId } from "@aegis/shared/customCards/isCustomSetId";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import type { AppRoute } from "@/routes";

const ROOM_CODE = /^[A-Z0-9]{4,8}$/i;

function decodeSegments(pathname: string): string[] | undefined {
  try {
    return pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return undefined;
  }
}

function parseSetPath([setId, section, target, ...rest]: string[]): AppRoute | undefined {
  if (!isCustomSetId(setId) || rest.length > 0) {
    return undefined;
  }
  if (section === undefined) {
    return customCardsRoutes.setPage({ setId });
  }
  if (section === "edit" && target === undefined) {
    return customCardsRoutes.setWorkspace({ setId });
  }
  if (section === "cards" && target === "new") {
    return customCardsRoutes.newCard({ setId });
  }
  if (section === "cards" && isCustomCardNumber(Number(target))) {
    return customCardsRoutes.editCard({ setId, cardNumber: Number(target) });
  }
  if (section === "decks" && target) {
    return customCardsRoutes.showcaseDeck({ setId, ...(target !== "new" && { deckId: target }) });
  }
  return undefined;
}

export function parseCustomCardsPath(pathname: string): AppRoute | undefined {
  const [area, section, first, second, ...rest] = decodeSegments(pathname) ?? [];
  if (area === "community" && section === "custom") {
    if (first === undefined) {
      return customCardsRoutes.browseSets();
    }
    if (first === "lab" && second === undefined) {
      return customCardsRoutes.cardLab();
    }
    return first === "sets" && second ? parseSetPath([second, ...rest]) : undefined;
  }
  if (section !== "custom") {
    return undefined;
  }
  if (area === "decks" && first) {
    const isNew = first === "new";
    const version = isNew ? rest[0] : second;
    if (
      rest.length > (isNew ? 1 : 0) ||
      (version !== undefined && (!/^\d+$/.test(version) || !isCustomBuildNumber(Number(version))))
    ) {
      return undefined;
    }
    const build = version === undefined ? undefined : Number(version);
    if (isNew) {
      return isCustomSetId(second) ? customCardsRoutes.newDeck({ setId: second, build }) : undefined;
    }
    return customCardsRoutes.deck({ deckId: first, build });
  }
  if (rest.length > 0) {
    return undefined;
  }
  if (area === "play" && first === undefined) {
    return customCardsRoutes.play();
  }
  if (area === "play" && first === "rooms" && second && ROOM_CODE.test(second)) {
    return customCardsRoutes.play({ roomCode: second.toUpperCase() });
  }
  return undefined;
}
