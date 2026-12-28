import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ShieldMinus } from "lucide-react";
import type { MatchReplay } from "@aegis/shared/replays";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import type { ReplayAnnotationEntry } from "@/replays/annotations/buildReplayAnnotationEntries";
import { buildReplayTimelineEvents } from "@/replays/buildReplayTimelineEvents";
import type { ReplayTimelineEvent } from "@/replays/ReplayTimelineEvent";
import { ReplayTimelineEventKind } from "@/replays/ReplayTimelineEventKind";

type Props = {
  replay: MatchReplay;
  logLines: readonly (string | undefined)[];
  index: number;
  annotations?: readonly ReplayAnnotationEntry[];
  onSeek: (index: number) => void;
  onJump: (index: number, endIndex?: number) => void;
};
type Segment = { event: ReplayTimelineEvent; start: number; end: number };
type Group = { position: number; events: ReplayTimelineEvent[] };
type GroupParams = { events: ReplayTimelineEvent[]; last: number; width: number };
type SegmentParams = { events: ReplayTimelineEvent[]; last: number };

function buildSegments({ events, last }: SegmentParams): Segment[] {
  const turns = events.filter((event) => event.kind === ReplayTimelineEventKind.TURN.value);
  return turns.map((event, position) => ({
    event,
    start: event.index,
    end: turns[position + 1]?.index ?? last,
  }));
}

function groupNearbyEvents({ events, last, width }: GroupParams): Group[] {
  const groups: Group[] = [];
  for (const event of events) {
    const position = event.index / last;
    const previous = groups.at(-1);
    if (previous && (position - previous.position) * width < 24) {
      previous.events.push(event);
    } else {
      groups.push({ position, events: [event] });
    }
  }
  return groups;
}

type AnnotationPinParams = { annotations: readonly ReplayAnnotationEntry[]; last: number };
type AnnotationPin = { target: number; entries: ReplayAnnotationEntry[] };

function groupAnnotationsByFrame({ annotations, last }: AnnotationPinParams): AnnotationPin[] {
  const pins = new Map<number, ReplayAnnotationEntry[]>();
  for (const entry of annotations) {
    const target = Math.min(entry.frameIndex, last);
    pins.set(target, [...(pins.get(target) ?? []), entry]);
  }
  return [...pins].map(([target, entries]) => ({ target, entries }));
}

export function ReplayTimeline({ replay, logLines, index: committedIndex, annotations = [], onSeek, onJump }: Props) {
  const { t } = useTranslation();
  const [scrubIndex, setScrubIndex] = useState<number>();
  const scrubTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrubTarget = useRef<number | undefined>(undefined);
  const index = scrubIndex ?? committedIndex;
  const root = useRef<HTMLDivElement>(null);
  const scale = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [width, setWidth] = useState(200);
  const [selectedIndex, setSelectedIndex] = useState<string>();
  const popupId = useId();
  const last = Math.max(1, replay.frames.length - 1);
  const events = useMemo(() => buildReplayTimelineEvents({ replay }), [replay]);
  const annotationPins = useMemo(() => groupAnnotationsByFrame({ annotations, last }), [annotations, last]);
  const segments = useMemo(() => buildSegments({ events, last }), [events, last]);
  const markers = useMemo(
    () =>
      [ReplayTimelineEventKind.DECISION.value, ReplayTimelineEventKind.SECURITY.value].flatMap((kind) =>
        groupNearbyEvents({ events: events.filter((event) => event.kind === kind), last, width }),
      ),
    [events, last, width],
  );
  const [hoverIndex, setHoverIndex] = useState<number>();
  const hoverSegment =
    hoverIndex === undefined ? undefined : segments.filter((segment) => segment.start <= hoverIndex).at(-1);

  const selected = markers.find((group) => `${group.events[0]!.kind}:${group.events[0]!.index}` === selectedIndex);

  useEffect(() => {
    const element = scale.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!selected) {
      return;
    }
    const current = root.current?.querySelector<HTMLButtonElement>(".replay-timeline__events button[aria-current]");
    const first = root.current?.querySelector<HTMLButtonElement>(".replay-timeline__events button");
    (current ?? first)?.focus();
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) {
        setSelectedIndex(undefined);
      }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [selected]);

  useEffect(() => () => clearTimeout(scrubTimer.current), []);

  function flushScrub() {
    clearTimeout(scrubTimer.current);
    scrubTimer.current = undefined;
    if (scrubTarget.current !== undefined) {
      onSeek(scrubTarget.current);
    }
  }

  function scrubTo(target: number) {
    setScrubIndex(target);
    scrubTarget.current = target;
    clearTimeout(scrubTimer.current);
    scrubTimer.current = setTimeout(flushScrub, 150);
  }

  function endScrub() {
    if (scrubIndex === undefined) {
      return;
    }
    flushScrub();
    scrubTarget.current = undefined;
    setScrubIndex(undefined);
  }

  function getEventLabel(event: ReplayTimelineEvent) {
    const definition = Object.values(ReplayTimelineEventKind).find((entry) => entry.value === event.kind)!;
    return t(definition.label, {
      name: replay.players[event.seat],
      turn: event.turn,
      amount: event.amount,
      action: event.index + 1,
    });
  }

  function getAnnotationLabel(entry: ReplayAnnotationEntry, target: number) {
    if (entry.kind === "note") {
      return t("replayAnnotations.timelineNote", {
        turn: entry.turn,
        action: target + 1,
        text: entry.note.title ?? entry.note.text,
      });
    }
    return t("replayAnnotations.timelineMarker", { emoji: entry.marker.emoji, turn: entry.turn, action: target + 1 });
  }

  function openAnnotations(target: number, entries: readonly ReplayAnnotationEntry[]) {
    const segment = entries.find((entry) => entry.kind === "note" && entry.note.endFrameIndex !== null);
    setSelectedIndex(undefined);
    onJump(target, segment?.kind === "note" ? (segment.note.endFrameIndex ?? undefined) : undefined);
  }

  function describeEvent(event: ReplayTimelineEvent) {
    return logLines.slice(event.index, event.index + 4).find(Boolean);
  }

  function seekToEvent(event: ReplayTimelineEvent) {
    onJump(event.index);
    setSelectedIndex(undefined);
    trigger.current?.focus();
  }

  function pointedIndex(clientX: number) {
    const bounds = scale.current!.getBoundingClientRect();
    return Math.round(Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width)) * last);
  }

  function renderMarkers() {
    return (
      <div className="replay-timeline__lane">
        {markers.map((group) => {
          const first = group.events[0]!;
          const grouped = group.events.length > 1;
          const amount = group.events.reduce((total, event) => total + event.amount, 0);
          const label = grouped
            ? t("replay.timeline.group", { count: group.events.length, action: first.index + 1 })
            : getEventLabel(first);
          return (
            <button
              key={`${first.kind}:${first.index}`}
              type="button"
              className="replay-timeline__marker"
              data-seat={first.seat}
              data-kind={first.kind}
              style={{ left: `${group.position * 100}%` }}
              title={label}
              aria-label={label}
              aria-current={group.events.some((event) => event.index === index) ? "step" : undefined}
              aria-expanded={selected === group}
              aria-controls={selected === group ? popupId : undefined}
              onClick={(event) => {
                trigger.current = event.currentTarget;
                onJump(first.index);
                const key = `${first.kind}:${first.index}`;
                setSelectedIndex((current) => (current === key ? undefined : key));
              }}
            >
              {first.kind === ReplayTimelineEventKind.DECISION.value ? null : (
                <>
                  <ShieldMinus size={14} aria-hidden="true" />
                  {amount > 1 ? <small>{amount}</small> : null}
                </>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      ref={root}
      className="replay-timeline"
      data-scrubbing={scrubIndex === undefined ? undefined : true}
      onKeyDown={(event) => {
        if (event.key === "Escape" && selected) {
          event.preventDefault();
          event.stopPropagation();
          setSelectedIndex(undefined);
          trigger.current?.focus();
        }
      }}
    >
      <div
        ref={scale}
        className="replay-timeline__scale"
        role="group"
        aria-label={t("replay.timeline.events")}
        onPointerMove={(event) => setHoverIndex(pointedIndex(event.clientX))}
        onPointerLeave={() => setHoverIndex(undefined)}
      >
        {annotationPins.length ? (
          <div className="replay-timeline__annotations">
            {annotationPins.map(({ target, entries }) => {
              const label = entries.map((entry) => getAnnotationLabel(entry, target)).join("; ");
              const marker = entries.find((entry) => entry.kind === "marker");
              return (
                <button
                  key={target}
                  type="button"
                  className="replay-timeline__annotation"
                  data-kind={marker ? "marker" : "note"}
                  style={{ left: `${(target / last) * 100}%` }}
                  title={label}
                  aria-label={label}
                  aria-current={target === index ? "step" : undefined}
                  onClick={() => openAnnotations(target, entries)}
                >
                  {marker?.kind === "marker" ? (
                    <span aria-hidden="true">{marker.marker.emoji}</span>
                  ) : (
                    <Icons.Pencil size={12} />
                  )}
                  {entries.length > 1 ? (
                    <span className="replay-timeline__annotation-count" aria-hidden="true">
                      {entries.length}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
        {renderMarkers()}
        <div className="replay-timeline__bar">
          {segments.map(({ event, start, end }) => {
            const label = getEventLabel(event);
            const span = (end - start) / last;
            return (
              <button
                key={start}
                type="button"
                className="replay-timeline__turn"
                data-seat={event.seat}
                data-played={start <= index || undefined}
                style={{ left: `${(start / last) * 100}%`, width: `${span * 100}%` }}
                title={label}
                aria-label={label}
                aria-current={start <= index && (index < end || end === last) ? "step" : undefined}
                onClick={(click) => {
                  setSelectedIndex(undefined);
                  onJump(click.detail === 0 ? start : pointedIndex(click.clientX));
                }}
              />
            );
          })}
          <span
            className="replay-timeline__progress"
            style={{ width: `${(index / last) * 100}%` }}
            aria-hidden="true"
          />
          <span className="replay-timeline__thumb" style={{ left: `${(index / last) * 100}%` }} aria-hidden="true" />
          <input
            type="range"
            min={0}
            max={replay.frames.length - 1}
            value={index}
            aria-label={t("replay.position")}
            onPointerDown={() => setScrubIndex(committedIndex)}
            onPointerUp={endScrub}
            onPointerCancel={endScrub}
            onLostPointerCapture={endScrub}
            onBlur={endScrub}
            onChange={(event) => {
              setSelectedIndex(undefined);
              const target = Number(event.target.value);
              if (scrubIndex === undefined) {
                onSeek(target);
              } else {
                scrubTo(target);
              }
            }}
          />
        </div>
        {hoverSegment && hoverIndex !== undefined ? (
          <span className="replay-timeline__hover" style={{ left: `${(hoverIndex / last) * 100}%` }} aria-hidden="true">
            {t("replay.timeline.turn", {
              turn: hoverSegment.event.turn,
              name: replay.players[hoverSegment.event.seat],
              action: hoverIndex + 1,
            })}
          </span>
        ) : null}
      </div>
      {selected ? (
        <div id={popupId} className="replay-timeline__events" role="group" aria-label={t("replay.timeline.events")}>
          {selected.events.map((event) => (
            <div className="replay-timeline__event" key={`${event.index}-${event.kind}-${event.seat}`}>
              <strong>{getEventLabel(event)}</strong>
              <span>{[`${t("replay.turn")} ${event.turn}`, describeEvent(event)].filter(Boolean).join(" · ")}</span>
              <button
                type="button"
                aria-current={event.index === index ? "step" : undefined}
                onClick={() => seekToEvent(event)}
              >
                {t("replay.timeline.seek", { action: event.index + 1 })}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
