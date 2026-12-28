import type { AppRoute } from "@/routes";
import { CollectionTab } from "@/screens/CollectionTab";

export function getLockedCustomCardsFallback({ screen, collectionTab, customCards }: AppRoute): AppRoute | undefined {
  if (screen === "collection" && collectionTab === CollectionTab.LAB.value) {
    return { screen: "collection" };
  }
  if (screen === "customLab" && customCards?.kind !== "set") {
    return { screen: "collection" };
  }
  if (screen === "customDeck") {
    return { screen: "deck" };
  }
  const isRoomInvite = customCards?.kind === "play" && customCards.roomCode !== undefined;
  return screen === "customPlay" && !isRoomInvite ? { screen: "lobby" } : undefined;
}
