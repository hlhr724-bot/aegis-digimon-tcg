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
  [`/play/custom/sets/${setId}`, customCardsRoutes.play({ setId })],
  ...Object.values(CustomPlayMode).map(({ value: mode }): [string, AppRoute] => [
    `/play/custom/sets/${setId}/${mode}`,
    customCardsRoutes.play({ setId, mode }),
  ]),
  [`/play/custom/sets/${setId}/42/bot`, customCardsRoutes.play({ setId, build: 42, mode: CustomPlayMode.BOT.value })],
  [`/play/custom/sets/${setId}/decks/deck-1`, customCardsRoutes.play({ setId, deckId: "deck-1" })],
  [`/play/custom/sets/${setId}/42/decks/deck-1`, customCardsRoutes.play({ setId, build: 42, deckId: "deck-1" })],
  [
    `/play/custom/sets/${setId}/42/decks/bot/bot`,
    customCardsRoutes.play({ setId, build: 42, deckId: "bot", mode: CustomPlayMode.BOT.value }),
  ],
  [
    `/play/custom/sets/${setId}/42/showcase/starter%20deck/private_manual`,
    customCardsRoutes.play({
      setId,
      build: 42,
      deckId: "starter deck",
      isShowcase: true,
      mode: CustomPlayMode.PRIVATE_MANUAL.value,
    }),
  ],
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

  it("keeps a room link free of the choices of the player who opens the room", () => {
    const mode = CustomPlayMode.PRIVATE_AUTOMATIC.value;
    const route = customCardsRoutes.play({ setId, build: 42, mode, roomCode: "ABC234", hostsRoom: true });
    expect(pathForRoute(route)).toBe("/play/custom/rooms/ABC234");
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
    "/play/custom/rooms/ABC234/bot",
    "/play/custom/bot",
    "/play/custom/sets",
    "/play/custom/sets/short",
    `/play/custom/sets/${setId}/0`,
    `/play/custom/sets/${setId}/1.5`,
    `/play/custom/sets/${setId}/ranked`,
    `/play/custom/sets/${setId}/constructor`,
    `/play/custom/sets/${setId}/42/decks`,
    `/play/custom/sets/${setId}/42/showcase`,
    `/play/custom/sets/${setId}/bot/42`,
    `/play/custom/sets/${setId}/42/decks/deck-1/bot/more`,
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
