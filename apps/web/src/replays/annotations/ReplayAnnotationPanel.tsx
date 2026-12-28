import { useMemo, useState } from "react";
import type { MatchReplay } from "@aegis/shared/replays";
import type { ReplayNoteCategory } from "@aegis/shared/replays/annotations/ReplayNoteCategory";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import {
  buildReplayAnnotationEntries,
  type ReplayAnnotationEntry,
} from "@/replays/annotations/buildReplayAnnotationEntries";
import { filterReplayAnnotationEntries } from "@/replays/annotations/filterReplayAnnotationEntries";
import { getReplayNoteCategoryLabel } from "@/replays/annotations/getReplayNoteCategoryLabel";
import { ReplayMarkerPicker } from "@/replays/annotations/ReplayMarkerPicker";
import { ReplayNoteCategorySelect } from "@/replays/annotations/ReplayNoteCategorySelect";
import { ReplayNoteForm } from "@/replays/annotations/ReplayNoteForm";
import { ReplayAnnotationTools } from "@/replays/annotations/ReplayAnnotationTools";
import type { ReplayAnnotationsState } from "@/replays/annotations/useReplayAnnotations";
import { ReplayComments } from "@/replays/comments/ReplayComments";
import "@/replays/annotations/replayAnnotations.css";

type Props = {
  replay: MatchReplay;
  annotations: ReplayAnnotationsState;
  index: number;
  skipThinking: boolean;
  shareId?: string;
  onJump: (index: number, endIndex?: number) => void;
  onWrite?: () => void;
  onClose: () => void;
};

export function ReplayAnnotationPanel({
  replay,
  annotations,
  index,
  skipThinking,
  shareId,
  onJump,
  onWrite,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [editingId, setEditingId] = useState<string>();
  const [composing, setComposing] = useState(false);
  const [category, setCategory] = useState<ReplayNoteCategory | null>(null);
  const [query, setQuery] = useState("");
  const lastIndex = replay.frames.length - 1;
  const turn = replay.frames[index]?.state.turnCount ?? 0;
  const entries = useMemo(
    () => buildReplayAnnotationEntries({ markers: annotations.markers, notes: annotations.notes }),
    [annotations.markers, annotations.notes],
  );

  const hasNotes = annotations.notes.length > 0;
  const shownEntries = hasNotes ? filterReplayAnnotationEntries({ entries, category, query }) : entries;

  function getMomentLabel(entry: ReplayAnnotationEntry) {
    const moment = { turn: entry.turn, action: entry.frameIndex + 1 };
    if (entry.kind === "note" && entry.note.endFrameIndex != null) {
      return t("replayAnnotations.segment", { ...moment, end: entry.note.endFrameIndex + 1 });
    }
    return t("replayAnnotations.moment", moment);
  }

  function removeEntry(entry: ReplayAnnotationEntry) {
    if (entry.kind === "marker") {
      void annotations.removeMarker(entry.id);
      return;
    }
    void annotations.removeNote(entry.id);
  }

  function renderEntry(entry: ReplayAnnotationEntry) {
    const removeLabel = t(entry.kind === "marker" ? "replayAnnotations.removeMarker" : "replayAnnotations.removeNote");
    if (entry.kind === "note" && editingId === entry.id) {
      return (
        <li key={entry.id} className="replay-annotations__editing">
          <ReplayNoteForm
            label="replayAnnotations.editNote"
            submitLabel="replayAnnotations.saveNote"
            initialText={entry.note.text}
            initialDetails={{
              title: entry.note.title,
              category: entry.note.category,
              endFrameIndex: entry.note.endFrameIndex,
            }}
            segment={{ frameIndex: entry.frameIndex, lastIndex }}
            onCancel={() => setEditingId(undefined)}
            onSubmit={async (text, details) => {
              const saved = await annotations.editNote({ noteId: entry.id, text, ...details });
              if (saved) {
                setEditingId(undefined);
              }
              return saved;
            }}
          />
        </li>
      );
    }
    return (
      <li key={entry.id} data-kind={entry.kind}>
        <button
          type="button"
          className="replay-annotations__moment"
          aria-current={entry.frameIndex === index ? "step" : undefined}
          onClick={() =>
            onJump(entry.frameIndex, entry.kind === "note" ? (entry.note.endFrameIndex ?? undefined) : undefined)
          }
        >
          <span className="replay-annotations__glyph" data-kind={entry.kind} aria-hidden="true">
            {entry.kind === "marker" ? entry.marker.emoji : <Icons.Pencil size={14} />}
          </span>
          <span className="replay-annotations__text">
            <small>
              {getMomentLabel(entry)}
              {entry.kind === "note" && entry.note.category
                ? ` · ${t(getReplayNoteCategoryLabel(entry.note.category))}`
                : null}
            </small>
            {entry.kind === "note" && entry.note.title ? <strong>{entry.note.title}</strong> : null}
            {entry.kind === "note" ? <span>{entry.note.text}</span> : null}
          </span>
        </button>
        {entry.kind === "note" ? (
          <Button
            size="sm"
            variant="ghost"
            icon={Icons.Pencil}
            aria-label={t("replayAnnotations.editNote")}
            title={t("replayAnnotations.editNote")}
            onClick={() => setEditingId(entry.id)}
          />
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          icon={Icons.Trash}
          aria-label={removeLabel}
          title={removeLabel}
          onClick={() => removeEntry(entry)}
        />
      </li>
    );
  }

  return (
    <aside id="replay-annotations" className="replay-annotations" aria-label={t("replayAnnotations.title")}>
      <header>
        <h2>
          {t("replayAnnotations.title")}
          {entries.length ? <span className="replay-annotations__count">{entries.length}</span> : null}
        </h2>
        <Button size="sm" variant="ghost" icon={Icons.X} aria-label={t("replayAnnotations.close")} onClick={onClose} />
      </header>
      {annotations.canAnnotate ? (
        <section className="replay-annotations__compose">
          <div className="replay-annotations__stepper">
            <Button
              size="sm"
              variant="ghost"
              icon={Icons.ChevronLeft}
              aria-label={t("replay.previous")}
              disabled={index <= 0}
              onClick={() => onJump(index - 1)}
            />
            <h3>{t("replayAnnotations.markMomentAt", { turn, action: index + 1 })}</h3>
            <Button
              size="sm"
              variant="ghost"
              icon={Icons.ChevronRight}
              aria-label={t("replay.next")}
              disabled={index >= lastIndex}
              onClick={() => onJump(index + 1)}
            />
          </div>
          <ReplayMarkerPicker onPick={(emoji) => void annotations.markMoment({ frameIndex: index, turn, emoji })} />
          {composing ? (
            <ReplayNoteForm
              label="replayAnnotations.addNote"
              submitLabel="replayAnnotations.saveNote"
              rows={2}
              focusOnMount
              segment={{ frameIndex: index, lastIndex }}
              onWrite={onWrite}
              onCancel={() => setComposing(false)}
              onSubmit={async (text, details) => {
                const saved = await annotations.addNote({ frameIndex: index, turn, text, ...details });
                if (saved) {
                  setComposing(false);
                }
                return saved;
              }}
            />
          ) : (
            <button type="button" className="replay-annotations__add-note" onClick={() => setComposing(true)}>
              <Icons.Pencil size={14} />
              {t("replayAnnotations.addNote")}
            </button>
          )}
        </section>
      ) : (
        <p className="replay-annotations__hint">{t("replayAnnotations.unavailable")}</p>
      )}
      {annotations.failed ? <p role="alert">{t("replayAnnotations.error")}</p> : null}
      {hasNotes ? (
        <div className="replay-annotations__filter">
          <input
            className="aegis-field__control"
            type="search"
            aria-label={t("replayAnnotations.search")}
            placeholder={t("replayAnnotations.search")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <ReplayNoteCategorySelect
            value={category}
            emptyLabel="replayAnnotations.categoryAll"
            onChange={setCategory}
          />
        </div>
      ) : null}
      {shownEntries.length === 0 ? (
        <p className="replay-annotations__empty">
          {t(entries.length ? "replayAnnotations.noMatches" : "replayAnnotations.empty")}
        </p>
      ) : (
        <ol className="replay-annotations__list">{shownEntries.map(renderEntry)}</ol>
      )}
      <ReplayComments matchId={replay.id} index={index} turn={turn} onJump={onJump} onWrite={onWrite} />
      <ReplayAnnotationTools
        replay={replay}
        annotations={annotations}
        entries={entries}
        index={index}
        skipThinking={skipThinking}
        shareId={shareId}
      />
    </aside>
  );
}
