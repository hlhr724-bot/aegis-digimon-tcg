import { useEffect, useState } from "react";
import type { ReplayCommentThread } from "@aegis/shared/replays/comments/ReplayCommentThread";
import { getCommentErrorKey } from "@/community/getCommentErrorKey";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import { ReplayNoteForm } from "@/replays/annotations/ReplayNoteForm";
import { replayCommentApi } from "@/replays/comments/replayCommentApi";

type Props = {
  matchId: string;
  index: number;
  turn: number;
  onJump: (index: number) => void;
  onWrite?: () => void;
};

export function ReplayComments({ matchId, index, turn, onJump, onWrite }: Props) {
  const { t } = useTranslation();
  const [thread, setThread] = useState<ReplayCommentThread>();
  const [error, setError] = useState<TranslationKey>();

  useEffect(() => {
    let active = true;
    setThread(undefined);
    replayCommentApi
      .list(matchId)
      .then((loaded) => {
        if (active) {
          setThread(loaded);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [matchId]);

  if (!thread?.available) {
    return null;
  }

  async function save(work: Promise<ReplayCommentThread>): Promise<boolean> {
    setError(undefined);
    try {
      setThread(await work);
      return true;
    } catch (failure) {
      setError(getCommentErrorKey(failure));
      return false;
    }
  }

  return (
    <section className="replay-comments" aria-labelledby="replay-comments-title">
      <h3 id="replay-comments-title">{t("replayAnnotations.comments.title")}</h3>
      <p className="replay-annotations__hint">{t("replayAnnotations.comments.hint")}</p>
      {thread.comments.length ? (
        <ol className="replay-annotations__list">
          {thread.comments.map((comment) => (
            <li key={comment.id}>
              <button
                type="button"
                className="replay-annotations__moment"
                aria-current={comment.frameIndex === index ? "step" : undefined}
                onClick={() => onJump(comment.frameIndex)}
              >
                <span className="replay-annotations__text">
                  <small>
                    {comment.author.displayName} ·{" "}
                    {t("replayAnnotations.moment", { turn: comment.turn, action: comment.frameIndex + 1 })}
                  </small>
                  <span>{comment.body}</span>
                </span>
              </button>
              {comment.canDelete ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Icons.Trash}
                  aria-label={t("community.comments.delete")}
                  title={t("community.comments.delete")}
                  onClick={() => void save(replayCommentApi.remove(matchId, comment.id))}
                />
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
      {error ? <p role="alert">{t(error)}</p> : null}
      <ReplayNoteForm
        label="replayAnnotations.comments.label"
        submitLabel="community.comments.post"
        rows={2}
        onWrite={onWrite}
        onSubmit={(body) => save(replayCommentApi.add(matchId, { frameIndex: index, turn, body }))}
      />
    </section>
  );
}
