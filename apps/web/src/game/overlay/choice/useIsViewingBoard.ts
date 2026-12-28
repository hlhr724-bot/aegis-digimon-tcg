import { useSyncExternalStore } from "react";
import { boardView } from "@/game/overlay/choice/boardView";

export function useIsViewingBoard(): boolean {
  return useSyncExternalStore(boardView.subscribe, boardView.isOpen, () => false);
}
