import type { AppRoute } from "@/routes";

export function getLockedCustomCardsFallback({ screen, customCards }: AppRoute): AppRoute | undefined {
  if (screen === "customLab" && customCards?.kind !== "set") {
    return { screen: "community" };
  }
  if (screen === "customDeck") {
    return { screen: "deck" };
  }
  const isRoomInvite = customCards?.kind === "play" && customCards.roomCode !== undefined;
  return screen === "customPlay" && !isRoomInvite ? { screen: "lobby" } : undefined;
}
