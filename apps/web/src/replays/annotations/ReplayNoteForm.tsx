import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { normalizeReplayNoteText } from "@aegis/shared/replays/annotations/normalizeReplayNoteText";
import {
  REPLAY_NOTE_MAX_LENGTH,
  REPLAY_NOTE_TITLE_MAX_LENGTH,
} from "@aegis/shared/replays/annotations/replayAnnotationLimits";
import type { ReplayNoteDetails } from "@aegis/shared/replays/annotations/ReplayNoteDetails";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import type { TranslationKey } from "@/i18n/translationTypes";
import { ReplayNoteCategorySelect } from "@/replays/annotations/ReplayNoteCategorySelect";
import "@/replays/annotations/replayAnnotations.css";

type Segment = { frameIndex: number; lastIndex: number };

type Props = {
  label: TranslationKey;
  submitLabel: TranslationKey;
  initialText?: string;
  initialDetails?: ReplayNoteDetails;
  segment?: Segment;
  rows?: number;
  focusOnMount?: boolean;
  onSubmit: (text: string, details: ReplayNoteDetails) => Promise<boolean> | boolean;
  onCancel?: () => void;
  onWrite?: () => void;
};

const EMPTY_DETAILS: ReplayNoteDetails = { title: null, category: null, endFrameIndex: null };

export function ReplayNoteForm({
  label,
  submitLabel,
  initialText = "",
  initialDetails = EMPTY_DETAILS,
  segment,
  rows = 3,
  focusOnMount = false,
  onSubmit,
  onCancel,
  onWrite,
}: Props) {
  const { t } = useTranslation();
  const fieldId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(initialText);
  const [details, setDetails] = useState(initialDetails);
  const [saving, setSaving] = useState(false);
  const text = normalizeReplayNoteText(draft);
  const endFrameIndex = segment && segment.frameIndex < segment.lastIndex ? (details.endFrameIndex ?? null) : null;

  useEffect(() => {
    if (focusOnMount) {
      field.current?.focus();
    }
  }, [focusOnMount]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text || saving) {
      return;
    }
    setSaving(true);
    const saved = await onSubmit(text, { ...details, endFrameIndex });
    setSaving(false);
    if (saved && !initialText) {
      setDraft("");
    }
  }

  return (
    <form className="replay-note-form" onSubmit={(event) => void submit(event)}>
      <label htmlFor={fieldId}>{t(label)}</label>
      <textarea
        ref={field}
        id={fieldId}
        value={draft}
        rows={rows}
        maxLength={REPLAY_NOTE_MAX_LENGTH}
        onFocus={onWrite}
        onChange={(event) => setDraft(event.target.value)}
      />
      {segment ? (
        <div className="replay-note-form__details">
          <input
            className="aegis-field__control"
            aria-label={t("replayAnnotations.noteTitle")}
            placeholder={t("replayAnnotations.noteTitle")}
            value={details.title ?? ""}
            maxLength={REPLAY_NOTE_TITLE_MAX_LENGTH}
            onChange={(event) => setDetails({ ...details, title: event.target.value || null })}
          />
          <ReplayNoteCategorySelect
            value={details.category}
            emptyLabel="replayAnnotations.categoryNone"
            onChange={(category) => setDetails({ ...details, category })}
          />
          <input
            className="aegis-field__control"
            type="number"
            inputMode="numeric"
            aria-label={t("replayAnnotations.endAction")}
            placeholder={t("replayAnnotations.endAction")}
            value={endFrameIndex === null ? "" : endFrameIndex + 1}
            min={segment.frameIndex + 2}
            max={segment.lastIndex + 1}
            disabled={segment.frameIndex >= segment.lastIndex}
            onChange={(event) =>
              setDetails({ ...details, endFrameIndex: event.target.value ? Number(event.target.value) - 1 : null })
            }
          />
        </div>
      ) : null}
      <div className="replay-note-form__actions">
        <small>
          {t("replayAnnotations.noteLength", { count: Array.from(draft).length, max: REPLAY_NOTE_MAX_LENGTH })}
        </small>
        {onCancel ? (
          <Button size="sm" variant="ghost" onClick={onCancel}>
            {t("replayAnnotations.cancel")}
          </Button>
        ) : null}
        <Button size="sm" type="submit" disabled={!text || saving}>
          {t(submitLabel)}
        </Button>
      </div>
    </form>
  );
}
