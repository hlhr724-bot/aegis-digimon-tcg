import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { isCustomBuildNumber } from "@aegis/shared/customCards/isCustomBuildNumber";
import { isCustomCardNumber } from "@aegis/shared/customCards/isCustomCardNumber";
import { isCustomSetId } from "@aegis/shared/customCards/isCustomSetId";
import type { DeckRoom } from "@/customCards/navigation/CustomCardsRoute";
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

function parsePlaySetPath([setId, ...choices]: string[]): AppRoute | undefined {
  const build = /^\d+$/.test(choices[0] ?? "") ? Number(choices.shift()) : undefined;
  const isShowcase = choices[0] === "showcase";
  const [section, deckId] = isShowcase || choices[0] === "decks" ? choices.splice(0, 2) : [];
  const [modeSegment, ...rest] = choices;
  const mode = Object.values(CustomPlayMode).find(({ value }) => value === modeSegment)?.value;
  if (
    !isCustomSetId(setId) ||
    (build !== undefined && !isCustomBuildNumber(build)) ||
    (section && !deckId) ||
    (modeSegment && !mode) ||
    rest.length > 0
  ) {
    return undefined;
  }
  return customCardsRoutes.play({ setId, build, deckId, ...(isShowcase && { isShowcase }), mode });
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
    const [version, ...invite] = isNew ? rest : [second, ...rest];
    if (version !== undefined && (!/^\d+$/.test(version) || !isCustomBuildNumber(Number(version)))) {
      return undefined;
    }
    const build = version === undefined ? undefined : Number(version);
    let room: DeckRoom | undefined;
    if (invite.length) {
      const [segment, code, mode] = invite;
      if (
        invite.length !== 3 ||
        segment !== "rooms" ||
        !code ||
        !ROOM_CODE.test(code) ||
        (mode !== CustomPlayMode.PRIVATE_AUTOMATIC.value && mode !== CustomPlayMode.PRIVATE_MANUAL.value)
      ) {
        return undefined;
      }
      room = { code: code.toUpperCase(), mode };
    }
    if (isNew) {
      return isCustomSetId(second) ? customCardsRoutes.newDeck({ setId: second, build, room }) : undefined;
    }
    return customCardsRoutes.deck({ deckId: first, build, room });
  }
  if (area === "play" && first === "sets" && second) {
    return parsePlaySetPath([second, ...rest]);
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
