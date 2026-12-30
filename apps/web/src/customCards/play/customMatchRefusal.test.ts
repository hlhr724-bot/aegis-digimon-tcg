import { expect, it } from "vitest";
import { pendingMatchNotice } from "@/game/screen/model/pendingMatchNotice";
import { customCardsPlayEn } from "@/i18n/customCardsPlay.en";
import type { Translate } from "@/i18n/translationTypes";

const t = ((key: string, params?: Record<string, string>) =>
  `${(customCardsPlayEn as Record<string, string>)[key] ?? key}${params?.reason ?? ""}`) as Translate;

function getNotice(error: string, customBuild?: string) {
  return pendingMatchNotice({
    status: "error",
    botError: undefined,
    error,
    vsBot: false,
    startMode: "casual",
    hostRoomCode: undefined,
    joinOptions: { displayName: "Tamer", customBuild },
    t,
  });
}

it.each([
  ["custom_cards_not_available", "Custom cards are not available"],
  ["custom_build_not_found", "This version is not available"],
  ["custom_build_not_allowed", "You cannot play this version here"],
  ["custom_build_mismatch", "The set or version does not match"],
  ["custom_build_not_loaded", "The server could not load this set"],
  ["illegal deck: too many copies", "This deck cannot play here"],
  ["room not found", "This room is closed"],
])("explains %s and leads back to Custom play", (error, title) => {
  const notice = getNotice(error, "K7M4Q2XP:3");
  expect(notice).toMatchObject({ title, actionLabel: "Back to Custom play", exitTo: "lobby", spinner: false });
  expect(notice.detail).not.toContain("custom_");
});

it("keeps the server's reason for an illegal deck", () => {
  expect(getNotice("illegal deck: too many copies", "K7M4Q2XP:3").detail).toContain("too many copies");
});

it("does not change the messages of official matches", () => {
  expect(getNotice("illegal deck: too many copies")).toMatchObject({
    title: "game.connectionLost",
    detail: "illegal deck: too many copies",
    actionLabel: "game.returnToLobby",
  });
});
