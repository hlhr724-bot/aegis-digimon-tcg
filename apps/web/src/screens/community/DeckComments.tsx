import { useEffect, useId, useState } from "react";
import { COMMUNITY_DECK_COMMENT_MAX, type CommunityDeckComment } from "@aegis/shared/decks/CommunityDeckComment";
import { getCommentErrorKey } from "@/community/getCommentErrorKey";
import { communityApi } from "@/community/client";
import { Alert, Button } from "@/design/primitives";
import { SectionHeading } from "@/design/surfaces";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";

type Params = {
  deckId: string;
  signedIn: boolean;
  onOpenPlayer?: (accountId: string) => void;
};

export function DeckComments({ deckId, signedIn, onOpenPlayer }: Params) {
  const { t, locale } = useTranslation();
  const bodyId = useId();
  const [comments, setComments] = useState<CommunityDeckComment[]>();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let current = true;
    communityApi
      .comments(deckId)
      .then((loaded) => {
        if (current) setComments(loaded);
      })
      .catch(() => {
        if (current) setComments([]);
      });
    return () => {
      current = false;
    };
  }, [deckId, signedIn]);

  const fail = (failure: unknown) => {
    setError(t(getCommentErrorKey(failure)));
  };

  const submit = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    setError(undefined);
    try {
      setComments(await communityApi.addComment(deckId, draft));
      setDraft("");
    } catch (failure) {
      fail(failure);
    } finally {
      setSending(false);
    }
  };

  const remove = async (commentId: number) => {
    setError(undefined);
    try {
      setComments(await communityApi.deleteComment(deckId, commentId));
    } catch (failure) {
      fail(failure);
    }
  };

  return (
    <section className="community-comments" aria-labelledby="community-comments-title">
      <SectionHeading id="community-comments-title" title={t("community.comments.title")} />
      {comments === undefined ? (
        <p role="status">{t("common.loading")}</p>
      ) : comments.length === 0 ? (
        <p className="community-comments__empty">{t("community.comments.empty")}</p>
      ) : (
        <ol className="community-comments__list">
          {comments.map((comment) => (
            <li key={comment.id} className="community-comments__item">
              <header className="community-comments__meta">
                {comment.author && onOpenPlayer ? (
                  <button
                    type="button"
                    className="community-author-link"
                    onClick={() => onOpenPlayer(comment.author!.id)}
                  >
                    {comment.author.displayName}
                  </button>
                ) : (
                  <strong>{comment.author?.displayName ?? t("community.comments.deletedPlayer")}</strong>
                )}
                <time dateTime={new Date(comment.createdAt).toISOString()}>
                  {new Date(comment.createdAt).toLocaleDateString(locale)}
                </time>
                {comment.canDelete ? (
                  <button
                    type="button"
                    className="community-comments__delete"
                    aria-label={t("community.comments.delete")}
                    onClick={() => void remove(comment.id)}
                  >
                    <Icons.Trash size={14} />
                  </button>
                ) : null}
              </header>
              <p className="community-comments__body">{comment.body}</p>
            </li>
          ))}
        </ol>
      )}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {signedIn ? (
        <form
          className="community-comments__form"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <label className="aegis-field__label" htmlFor={bodyId}>
            {t("community.comments.label")}
          </label>
          <textarea
            id={bodyId}
            className="aegis-field__control"
            rows={3}
            maxLength={COMMUNITY_DECK_COMMENT_MAX}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="community-comments__actions">
            <span className="aegis-field__message">
              {draft.length}/{COMMUNITY_DECK_COMMENT_MAX}
            </span>
            <Button type="submit" size="sm" disabled={sending || !draft.trim()}>
              {t("community.comments.post")}
            </Button>
          </div>
        </form>
      ) : (
        <p className="community-comments__empty">{t("community.comments.signIn")}</p>
      )}
    </section>
  );
}
