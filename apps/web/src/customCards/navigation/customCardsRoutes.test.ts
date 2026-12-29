import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { describe, expect, it } from "vitest";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { getLockedCustomCardsFallback } from "@/customCards/navigation/getLockedCustomCardsFallback";
import { pathForRoute, routeFromPathname, type AppRoute } from "@/routes";

const setId = "K7M4Q2XP";
const routes: [string, AppRoute][] = [
  ["/community/custom", customCardsRoutes.browseSets()],
  ["/community/custom/lab", customCardsRoutes.cardLab()],
  [`/community/custom/sets/${setId}`, customCardsRoutes.setPage({ setId })],
  [`/community/custom/sets/${setId}/edit`, customCardsRoutes.setWorkspace({ setId })],
  [`/community/custom/sets/${setId}/cards/new`, customCardsRoutes.newCard({ setId })],
  [`/community/custom/sets/${setId}/cards/6`, customCardsRoutes.editCard({ setId, cardNumber: 6 })],
  [`/community/custom/sets/${setId}/decks/new`, customCardsRoutes.showcaseDeck({ setId })],
  [
    `/community/custom/sets/${setId}/decks/starter%20deck`,
    customCardsRoutes.showcaseDeck({ setId, deckId: "starter deck" }),
  ],
  ["/decks/custom/deck-1", customCardsRoutes.deck({ deckId: "deck-1" })],
  [`/decks/custom/new/${setId}`, customCardsRoutes.newDeck({ setId })],
  ["/decks/custom/new/" + setId + "/42", customCardsRoutes.newDeck({ setId, build: 42 })],
  ["/decks/custom/deck-1/42", customCardsRoutes.deck({ deckId: "deck-1", build: 42 })],
  [
    "/decks/custom/new/" + setId + "/42/rooms/ABC234/private_automatic",
    customCardsRoutes.newDeck({
      setId,
      build: 42,
      room: { code: "ABC234", mode: CustomPlayMode.PRIVATE_AUTOMATIC.value },
    }),
  ],
  [
    "/decks/custom/personal/42/rooms/ABC234/private_manual",
    customCardsRoutes.deck({
      deckId: "personal",
      build: 42,
      room: { code: "ABC234", mode: CustomPlayMode.PRIVATE_MANUAL.value },
    }),
  ],
  ["/play/custom", customCardsRoutes.play()],
  ["/play/custom/rooms/ABC234", customCardsRoutes.play({ roomCode: "ABC234" })],
];

describe("custom card routes", () => {
  it.each(routes)("round-trips %s", (path, route) => {
    expect(pathForRoute(route)).toBe(path);
    expect(routeFromPathname(path)).toEqual(route);
  });

  it("uses the area root when a tab opens a screen without a target", () => {
    expect(pathForRoute({ screen: "customPlay" })).toBe("/play/custom");
    expect(pathForRoute({ screen: "customLab" })).toBe("/community/custom");
  });

  it("keeps prefilled play choices out of the address", () => {
    expect(pathForRoute(customCardsRoutes.play({ setId, deckId: "deck-1", mode: "bot" }))).toBe("/play/custom");
  });

  it.each([
    "/decks/custom/new/" + setId + "/0",
    "/decks/custom/new/" + setId + "/1.5",
    "/decks/custom/deck-1/abc",
    "/decks/custom/deck-1/2/more",
    "/decks/custom/deck-1/2/rooms/ABC234/bot",
    "/decks/custom/new/" + setId + "/2/rooms/x/private_manual",
    "/community/custom/sets/short",
    `/community/custom/sets/${setId}/cards/0`,
    `/community/custom/sets/${setId}/cards/1.5`,
    `/community/custom/sets/${setId}/edit/more`,
    "/community/custom/lab/more",
    "/community/custom/more",
    "/collection/lab",
    "/collection/lab/mine",
    `/collection/lab/sets/${setId}`,
    "/decks/custom",
    "/decks/custom/new",
    "/play/custom/rooms/no",
    "/community/custom/sets/%E0%A4%A",
  ])("rejects %s", (path) => {
    expect(routeFromPathname(path)).toBeUndefined();
  });

  it("keeps the official addresses", () => {
    expect(routeFromPathname("/collection")).toEqual({ screen: "collection" });
    expect(routeFromPathname("/collection/boosters")).toEqual({ screen: "collection", collectionTab: "boosters" });
    expect(routeFromPathname("/decks")).toEqual({ screen: "deck" });
    expect(routeFromPathname("/play/rooms")).toEqual({ screen: "watch" });
  });

  it("leaves only the shared set page and a room invite open without access", () => {
    const openPaths = routes.filter(([, route]) => !getLockedCustomCardsFallback(route)).map(([path]) => path);
    expect(openPaths).toEqual([`/community/custom/sets/${setId}`, "/play/custom/rooms/ABC234"]);
    expect(getLockedCustomCardsFallback(customCardsRoutes.browseSets())).toEqual({ screen: "community" });
    expect(getLockedCustomCardsFallback(customCardsRoutes.cardLab())).toEqual({ screen: "community" });
    expect(getLockedCustomCardsFallback({ screen: "customPlay" })).toEqual({ screen: "lobby" });
    expect(getLockedCustomCardsFallback({ screen: "collection" })).toBeUndefined();
  });
});
