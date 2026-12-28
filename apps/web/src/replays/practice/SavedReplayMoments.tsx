import type { ReplayPosition } from "@aegis/shared/replays/practice/ReplayPosition";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n";
import { ReplayPracticeButtons } from "@/replays/practice/ReplayPracticeButtons";
import type { ReplayPracticeOpponent } from "@/replays/practice/ReplayPracticeOpponent";
import { savedReplayPositions } from "@/replays/practice/savedReplayPositions";
import "@/replays/practice/savedReplayMoments.css";

export function SavedReplayMoments({
  onPlay,
}: {
  onPlay: (position: ReplayPosition, opponent: ReplayPracticeOpponent) => void;
}) {
  const { t, locale } = useTranslation();
  const saved = savedReplayPositions.useList();
  if (saved.length === 0) return null;
  return (
    <section className="profile-history saved-replay-moments" aria-labelledby="saved-replay-moments-title">
      <header className="profile-history__header">
        <h2 id="saved-replay-moments-title">{t("replay.savedMoments.title")}</h2>
      </header>
      <p className="profile-history__state">{t("replay.savedMoments.hint")}</p>
      <ul>
        {saved.map(({ id, savedAt, position }) => {
          const name = t("replay.savedMoments.name", {
            player: position.seats[0].name,
            opponent: position.seats[1].name,
            turn: position.turnCount + 1,
          });
          const date = new Date(savedAt);
          return (
            <li key={id}>
              <div className="saved-replay-moments__name">
                <strong>{name}</strong>
                <time dateTime={date.toISOString()}>
                  {date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}
                </time>
              </div>
              <div className="saved-replay-moments__actions">
                <ReplayPracticeButtons position={position} onPlay={onPlay} />
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Icons.Trash}
                  aria-label={`${t("replay.delete")}: ${name}`}
                  onClick={() => savedReplayPositions.remove(id)}
                >
                  {t("replay.delete")}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
