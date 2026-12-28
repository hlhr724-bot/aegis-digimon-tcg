import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ReplayPosition } from "@aegis/shared/replays/practice/ReplayPosition";
import { Icons } from "@/design/icons";
import { Button, IconButton } from "@/design/primitives";
import { useTranslation } from "@/i18n";
import { ReplayPracticeButtons } from "@/replays/practice/ReplayPracticeButtons";
import { ReplayPracticeOpponent } from "@/replays/practice/ReplayPracticeOpponent";
import { SavedReplayMomentBoard } from "@/replays/practice/SavedReplayMomentBoard";
import { savedReplayPositions } from "@/replays/practice/savedReplayPositions";
import "@/replays/practice/savedReplayMoments.css";

const FIRST_SHOWN = 6;

export function SavedReplayMoments({
  onPlay,
}: {
  onPlay: (position: ReplayPosition, opponent: ReplayPracticeOpponent) => void;
}) {
  const { t, locale } = useTranslation();
  const saved = savedReplayPositions.useList();
  const [showAll, setShowAll] = useState(false);
  const section = useRef<HTMLElement>(null);
  if (saved.length === 0) return null;
  const shown = showAll ? saved : saved.slice(0, FIRST_SHOWN);

  function removeMoment(id: string, index: number) {
    const previousSection = section.current?.previousElementSibling;
    flushSync(() => savedReplayPositions.remove(id));
    const deleteButtons = section.current?.querySelectorAll<HTMLButtonElement>(".saved-replay-moments__delete");
    const nextFocus = deleteButtons
      ? deleteButtons[Math.min(index, deleteButtons.length - 1)]
      : previousSection?.querySelector<HTMLButtonElement>("button:not(:disabled)");
    nextFocus?.focus();
  }

  function showRest() {
    flushSync(() => setShowAll(true));
    section.current?.querySelectorAll<HTMLHeadingElement>("h3")[FIRST_SHOWN]?.focus();
  }

  return (
    <section
      ref={section}
      className="profile-history saved-replay-moments"
      aria-labelledby="saved-replay-moments-title"
    >
      <header className="profile-history__header">
        <h2 id="saved-replay-moments-title">{t("replay.savedMoments.title")}</h2>
      </header>
      <p className="profile-history__state">{t("replay.savedMoments.hint")}</p>
      <ul>
        {shown.map(({ id, savedAt, position }, index) => {
          const [player, opponent] = position.seats;
          const turn = position.turnCount + 1;
          const name = t("replay.savedMoments.name", { player: player.name, opponent: opponent.name, turn });
          const headingId = `saved-replay-moment-${id}`;
          const date = new Date(savedAt);
          return (
            <li key={id}>
              <header className="saved-replay-moments__heading">
                <h3 id={headingId} tabIndex={-1} aria-label={name} title={name}>
                  {t("replayAnnotations.chapterStart", { first: player.name, second: opponent.name })}
                </h3>
                <IconButton
                  className="saved-replay-moments__delete"
                  size="sm"
                  variant="ghost"
                  label={`${t("replay.delete")}: ${name}`}
                  title={t("replay.delete")}
                  onClick={() => removeMoment(id, index)}
                >
                  <Icons.Trash size={16} />
                </IconButton>
                <p>
                  {t("ranked.report.turnLabel", { turn })} ·{" "}
                  <time dateTime={date.toISOString()}>
                    {date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                </p>
              </header>
              <SavedReplayMomentBoard position={position} />
              <div className="saved-replay-moments__actions">
                <ReplayPracticeButtons
                  position={position}
                  primary={ReplayPracticeOpponent.BOT.value}
                  describedBy={headingId}
                  onPlay={onPlay}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length < saved.length ? (
        <Button className="saved-replay-moments__rest" variant="secondary" onClick={showRest}>
          {t("spectator.liveShowMore", { count: saved.length - shown.length })}
        </Button>
      ) : null}
    </section>
  );
}
