import { describe, expect, it } from "vitest";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { getLockedCustomCardsFallback } from "@/customCards/navigation/getLockedCustomCardsFallback";
import { pathForRoute, routeFromPathname, type AppRoute } from "@/routes";

const setId = "K7M4Q2XP";
const routes: [string, AppRoute][] = [
  ["/collection/lab", customCardsRoutes.browseSets()],
  ["/collection/lab/mine", customCardsRoutes.mySets()],
  [`/collection/lab/sets/${setId}`, customCardsRoutes.setPage({ setId })],
  [`/collection/lab/sets/${setId}/edit`, customCardsRoutes.setWorkspace({ setId })],
  [`/collection/lab/sets/${setId}/cards/new`, customCardsRoutes.newCard({ setId })],
  [`/collection/lab/sets/${setId}/cards/6`, customCardsRoutes.editCard({ setId, cardNumber: 6 })],
  [`/collection/lab/sets/${setId}/decks/new`, customCardsRoutes.showcaseDeck({ setId })],
  [
    `/collection/lab/sets/${setId}/decks/starter%20deck`,
    customCardsRoutes.showcaseDeck({ setId, deckId: "starter deck" }),
  ],
  ["/decks/custom/deck-1", customCardsRoutes.deck({ deckId: "deck-1" })],
  [`/decks/custom/new/${setId}`, customCardsRoutes.newDeck({ setId })],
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
    expect(pathForRoute({ screen: "collection", collectionTab: "lab" })).toBe("/collection/lab");
  });

  it("keeps prefilled play choices out of the address", () => {
    expect(pathForRoute(customCardsRoutes.play({ setId, deckId: "deck-1", mode: "bot" }))).toBe("/play/custom");
  });

  it.each([
    "/collection/lab/sets/short",
    `/collection/lab/sets/${setId}/cards/0`,
    `/collection/lab/sets/${setId}/cards/1.5`,
    `/collection/lab/sets/${setId}/edit/more`,
    "/collection/lab/mine/more",
    "/decks/custom",
    "/decks/custom/new",
    "/play/custom/rooms/no",
    "/collection/lab/sets/%E0%A4%A",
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
    expect(openPaths).toEqual([`/collection/lab/sets/${setId}`, "/play/custom/rooms/ABC234"]);
    expect(getLockedCustomCardsFallback({ screen: "customPlay" })).toEqual({ screen: "lobby" });
    expect(getLockedCustomCardsFallback({ screen: "collection" })).toBeUndefined();
  });
});
