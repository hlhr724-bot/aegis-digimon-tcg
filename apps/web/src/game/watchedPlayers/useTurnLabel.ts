import { Side } from "@/game/side";
import { useWatchedPlayers } from "@/game/watchedPlayers/useWatchedPlayers";
import { useTranslation } from "@/i18n/useTranslation";

export function useTurnLabel(): (side: Side) => string {
  const { t } = useTranslation();
  const watchedPlayers = useWatchedPlayers();
  return (side) => {
    if (watchedPlayers) {
      return t("game.playerTurn", { name: watchedPlayers[side] });
    }
    return t(side === Side.Viewer ? "game.yourTurn" : "game.opponentsTurn");
  };
}
