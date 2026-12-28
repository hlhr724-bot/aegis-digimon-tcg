import { UsedDeckDialog } from "@/game/UsedDeckDialog";
import { getReplayResult } from "@/replays/getReplayResult";
import { useReplayEnding } from "@/replays/useReplayEnding";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { MatchReplay, Seat } from "@aegis/shared";
import { GameScreen } from "../game/GameScreen";
import { buildMatchLog } from "../game/matchLog";
import { LogEffectTags } from "@/game/log/LogEffectTags";
import type { PresentationControls, PresentationProbe } from "../game/presentationProbe";
import { EFFECT_UNIT_TRACK } from "@/game/match/effectSequence";
import { useTranslation, type TranslationKey } from "../i18n";
import { Icons } from "../design/icons";
import { Button, Switch } from "../design/primitives";
import { createPlaybackClock, frameDelay, playbackState, presentationEnd, turnPositions } from "./playback";
import { SEQUENTIAL_PACING_ENABLED } from "../features";
import { createAnimationPlayback } from "../game/animationPlayback";
import { ReplayRecording } from "./ReplayRecording";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { ReplayControls } from "@/replays/ReplayControls";
import { ReplayTimeline } from "@/replays/ReplayTimeline";
import { buildReplayDecisionLogEntries } from "@/replays/decisions/buildReplayDecisionLogEntries";
import { ReplayHistoryDecision } from "@/replays/decisions/ReplayHistoryDecision";
import { interpolateReplayClock } from "@/replays/clock/interpolateReplayClock";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useMediaQuery } from "@/design/useMediaQuery";
import { useFullscreen } from "@/game/screen/hooks/useFullscreen";
import { ReplayQuickAnnotate } from "@/replays/annotations/ReplayQuickAnnotate";
import { ReplayAnnotationPanel } from "@/replays/annotations/ReplayAnnotationPanel";
import { useReplayAnnotations } from "@/replays/annotations/useReplayAnnotations";
import { buildReplayAnnotationEntries } from "@/replays/annotations/buildReplayAnnotationEntries";
import { ReplayLogCopyButton } from "@/replays/ReplayLogCopyButton";
import type { DeckListing } from "@/game/decks";
import type { ReplayPosition } from "@aegis/shared/replays/practice/ReplayPosition";
import { buildReplayPosition } from "@/replays/practice/buildReplayPosition";
import { ReplayPracticeButtons } from "@/replays/practice/ReplayPracticeButtons";
import type { ReplayPracticeOpponent } from "@/replays/practice/ReplayPracticeOpponent";
import { savedReplayPositions } from "@/replays/practice/savedReplayPositions";
import { isArenaTypingTarget } from "@/game/input/isArenaTypingTarget";

const emptyDeck = { mainDeck: [], eggDeck: [] };
const ANNOTATION_SHEET_QUERY = "(width < 600px)";
const IDLE_MS = 2500;
const CHROME_IN_USE =
  ".replay-controls:hover, .replay-player__tools:hover, .replay-player__heading:hover, .replay-recording-trigger:hover, .replay-controls details[open], .replay-controls:has(:focus-visible), .replay-player__tools:has(:focus-visible), .replay-player__heading:has(:focus-visible)";
const acknowledgeDecision = () => undefined;

export function ReplayPlayer({
  replay,
  onClose,
  devProbe,
  initialIndex = 0,
  shareId,
  onCopyDeck,
  onPlayFromHere,
}: {
  replay: MatchReplay;
  onClose: () => void;
  devProbe?: PresentationProbe;
  initialIndex?: number;
  shareId?: string;
  onCopyDeck?: (deck: DeckListing) => void;
  onPlayFromHere?: (position: ReplayPosition, opponent: ReplayPracticeOpponent) => void;
}) {
  const observer = useRef(devProbe);
  observer.current = devProbe;
  const { t, locale } = useTranslation();
  const fullscreen = useFullscreen();
  const [cursor, setCursor] = useState(() => {
    const start = Math.max(0, Math.min(replay.frames.length - 1, initialIndex));
    return { index: start, from: start, epoch: 0, animate: false };
  });
  const [playing, setPlaying] = useState(false);
  const [segment, setSegment] = useState<{ start: number; end: number }>();
  const segmentEndVersion = useRef<number | undefined>(undefined);
  segmentEndVersion.current = segment && replay.frames[segment.end]?.state.stateVersion;
  const segmentPassed = useRef(false);
  const [jumping, setJumping] = useState(false);
  const pendingJump = useRef<number | undefined>(undefined);
  const [settled, setSettled] = useState(true);
  const clock = useMemo(() => createPlaybackClock(), []);
  const [speed, setSpeed] = useState(1);
  const [skipThinking, setSkipThinking] = useState(true);
  const [deckSeat, setDeckSeat] = useState<Seat>();
  const [showHand, setShowHand] = useState(true);
  const [viewerSeat, setViewerSeat] = useState<Seat>(replay.viewerSeat === 1 ? 1 : 0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [annotationsOpen, setAnnotationsOpen] = useState(false);
  const annotations = useReplayAnnotations({ matchId: replay.id });
  const annotationEntries = useMemo(
    () =>
      buildReplayAnnotationEntries({
        markers: annotations.markers,
        notes: annotations.notes,
      }),
    [annotations.markers, annotations.notes],
  );
  const [controlsVisible, setControlsVisible] = useState(true);
  const [controlsInset, setControlsInset] = useState(0);
  const [idle, setIdle] = useState(false);
  const annotationSheet = useMediaQuery(ANNOTATION_SHEET_QUERY) && annotationsOpen;
  const [recordingMode, setRecordingMode] = useState(false);
  const history = useRef<HTMLElement>(null);
  const historyToggle = useRef<HTMLButtonElement>(null);
  const surface = useRef<HTMLElement>(null);
  const controls = useRef<PresentationControls | undefined>(undefined);
  const painted = useMemo(
    () =>
      createAnimationPlayback(() =>
        (surface.current?.querySelector(".replay-player__board")?.getAnimations({ subtree: true }) ?? []).filter(
          (animation) => !(animation instanceof CSSAnimation && animation.animationName === "replay-board-enter"),
        ),
      ),
    [],
  );
  useEffect(() => {
    let frameId: number;
    const sync = () => {
      painted.apply(speed, !playing && !jumping && !settled);
      frameId = requestAnimationFrame(sync);
    };
    sync();
    return () => cancelAnimationFrame(frameId);
  }, [painted, speed, playing, jumping, settled]);
  useEffect(() => () => painted.release(), [painted]);
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const turns = useMemo(() => turnPositions(replay), [replay]);
  const atSegmentEnd = segment !== undefined && cursor.index >= segment.end;
  const shownIndex = Math.min(cursor.index, segment?.end ?? cursor.index);
  const atEnd = shownIndex === replay.frames.length - 1;
  const practicePosition = useMemo(
    () => (onPlayFromHere ? buildReplayPosition({ replay, index: shownIndex, seat: viewerSeat }) : undefined),
    [onPlayFromHere, replay, shownIndex, viewerSeat],
  );
  const [momentNotice, setMomentNotice] = useState<{ index: number; key: TranslationKey }>();
  const saveMoment = (position: ReplayPosition) => {
    const key = savedReplayPositions.save(position)
      ? "replay.momentSaved"
      : savedReplayPositions.list().length >= savedReplayPositions.limit
        ? "replay.savedMoments.full"
        : "replay.savedMoments.failed";
    setMomentNotice({ index: shownIndex, key });
  };
  const resultVisible = atEnd && settled && !playing;
  const endingFinished = useReplayEnding({ visible: resultVisible });
  const result = useMemo(() => getReplayResult({ replay, viewerSeat }), [replay, viewerSeat]);
  const [clockProgress, setClockProgress] = useState(0);
  const frameState = useMemo(() => playbackState(replay, cursor.index, showHand), [replay, cursor.index, showHand]);
  const state = useMemo(
    () => interpolateReplayClock(frameState, replay.frames[cursor.index + 1]?.state, clockProgress),
    [frameState, replay, cursor.index, clockProgress],
  );
  const probe = useMemo<PresentationProbe>(
    () => ({
      onQueue(next) {
        controls.current = next;
        next.queue.setRate(speedRef.current);
        next.queue.resume();
        observer.current?.onQueue?.(next);
      },
      onStep(event) {
        if (
          event.phase === "started" &&
          event.step.track === EFFECT_UNIT_TRACK &&
          event.batch &&
          segmentEndVersion.current !== undefined &&
          event.batch.stateVersion > segmentEndVersion.current
        ) {
          segmentPassed.current = true;
        }
        observer.current?.onStep?.(event);
      },
      onBatch(batch) {
        observer.current?.onBatch?.(batch);
      },
      onBoard(board) {
        const shownVersion = board.displayed.stateVersion;
        if (
          segmentEndVersion.current !== undefined &&
          shownVersion > segmentEndVersion.current &&
          shownVersion !== board.live.stateVersion
        ) {
          segmentPassed.current = true;
        }
        observer.current?.onBoard?.(board);
      },
    }),
    [],
  );
  const frameLines = useMemo(
    () =>
      replay.frames.map(
        (entry) =>
          buildMatchLog(entry.events, replay.viewerSeat === 1 ? 1 : 0, new Map(), t, 1, {
            0: replay.players[0],
            1: replay.players[1],
          })[0],
      ),
    [replay, t],
  );
  const logLines = useMemo(() => frameLines.map((line) => line?.text), [frameLines]);
  const labels = useMemo(
    () =>
      logLines.map(
        (line, index) =>
          (replay.stoppedAtRulesChange && index === logLines.length - 1 ? t("replay.finished") : line) ??
          `${t("replay.turn")} ${replay.frames[index]!.state.turnCount} · ${replay.frames[index]!.state.phase}`,
      ),
    [logLines, replay, t],
  );
  const presentedFrames = useMemo(
    () => (cursor.animate ? replay.frames.slice(cursor.from, cursor.index + 1) : []),
    [replay, cursor],
  );
  const batches = useMemo(
    () =>
      presentedFrames.map((entry, offset) => ({
        id: entry.events[0]?.batch ?? `replay-${cursor.from + offset}`,
        stateVersion: entry.state.stateVersion,
        events: entry.events,
      })),
    [presentedFrames, cursor.from],
  );
  // Every dependency in this causal span arrives before the queue waits for it.
  const historyEvents = useMemo(
    () => replay.frames.slice(0, cursor.index + 1).flatMap((frame) => frame.events),
    [replay, cursor.index],
  );
  const getCardName = useTranslatedCardName();
  const decisionsByFrame = useMemo(
    () => buildReplayDecisionLogEntries({ replay, getCardName, t }),
    [replay, getCardName, t],
  );
  const decisionLogEntries = useMemo(
    () => decisionsByFrame.slice(0, cursor.index + 1).flat(),
    [decisionsByFrame, cursor.index],
  );
  const decisionLines = useMemo(
    () =>
      decisionsByFrame.map((entries) =>
        entries.map(({ playerName, question, choices }) =>
          t("replay.decision.logLine", {
            name: playerName,
            question,
            answer: choices.items
              .map(({ cardId, text, effect }) =>
                [cardId ? `${text} (${cardId})` : text, effect].filter(Boolean).join(" — "),
              )
              .join(", "),
          }),
        ),
      ),
    [decisionsByFrame, t],
  );
  const events = useMemo(() => presentedFrames.flatMap((entry) => entry.events), [presentedFrames]);
  const snapshotStart = Math.min(Math.max(0, cursor.index - 39), Math.max(0, cursor.from - 1));
  const connection = useMemo(
    () => ({
      room: undefined,
      status: "connected" as const,
      state,
      events,
      batches,
      decision: undefined,
      acknowledgeDecision,
      error: undefined,
      snapshots: replay.frames.slice(snapshotStart, cursor.index + 1).map((entry, offset) => ({
        stateVersion: entry.state.stateVersion,
        state: playbackState(replay, snapshotStart + offset, showHand),
      })),
      sessionId: `replay-seat-${viewerSeat}`,
      roomCode: "",
    }),
    [state, events, batches, viewerSeat, replay, cursor.index, snapshotStart, showHand],
  );

  useEffect(() => {
    clock.configure(speed, playing);
    controls.current?.queue.setRate(speed);
  }, [clock, speed, playing]);
  useEffect(() => {
    setClockProgress(0);
    if (!playing || !replay.frames[cursor.index]!.state.matchTimer) return;
    const delay = Math.max(1, frameDelay(replay, cursor.index, 1, skipThinking));
    const interval = setInterval(() => setClockProgress(Math.min(1, clock.elapsed() / delay)), 250);
    return () => clearInterval(interval);
  }, [clock, playing, replay, cursor.index, skipThinking]);
  useEffect(() => {
    if (!playing && !jumping) return;
    const interval = setInterval(() => {
      const queueIdle = controls.current?.queue.isIdle() ?? false;
      if (segment && cursor.index > segment.end && (queueIdle || segmentPassed.current)) {
        seek(segment.end);
        return;
      }
      if (!queueIdle) return;
      if (!playing || atEnd || atSegmentEnd) {
        setSettled(true);
        setPlaying(false);
        setJumping(false);
        return;
      }
      if (clock.elapsed() < frameDelay(replay, cursor.index, 1, skipThinking)) return;
      clock.reset();
      setSettled(false);
      setCursor((current) => ({
        ...current,
        from: current.index + 1,
        index: presentationEnd(replay, current.index + 1),
        animate: true,
      }));
    }, 50);
    return () => clearInterval(interval);
  }, [clock, playing, jumping, atEnd, atSegmentEnd, segment, replay, cursor.index, skipThinking]);
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout>;
    const rest = () => {
      if (element.querySelector(CHROME_IN_USE)) {
        timer = setTimeout(rest, IDLE_MS);
        return;
      }
      setIdle(true);
    };
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(rest, IDLE_MS);
    };
    const activity = ["pointermove", "pointerdown", "wheel", "touchstart"] as const;
    for (const type of activity) element.addEventListener(type, wake, { passive: true });
    window.addEventListener("keydown", wake);
    timer = setTimeout(rest, IDLE_MS);
    return () => {
      clearTimeout(timer);
      for (const type of activity) element.removeEventListener(type, wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);
  useEffect(() => {
    if (!historyOpen) return;
    history.current?.querySelector<HTMLElement>('[aria-current="step"]')?.scrollIntoView({ block: "nearest" });
  }, [historyOpen, shownIndex]);
  useEffect(() => {
    if (!historyOpen) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setHistoryOpen(false);
        historyToggle.current?.focus();
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [historyOpen]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (deckSeat !== undefined || isArenaTypingTarget(event.target)) return;
      if (event.code === "Space") {
        if (activatesOnSpace(event.target)) return;
        event.preventDefault();
        togglePlay();
      } else if (event.key.toLowerCase() === "v") {
        event.preventDefault();
        setControlsVisible((visible) => !visible);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });

  useEffect(() => {
    if (pendingJump.current === undefined) return;
    const timeout = setTimeout(() => {
      const start = pendingJump.current;
      pendingJump.current = undefined;
      if (start !== undefined) animateFrom(start);
    }, 220);
    return () => clearTimeout(timeout);
  }, [cursor.epoch]);

  function animateFrom(start: number) {
    setSettled(false);
    setJumping(true);
    controls.current?.queue.resume();
    setCursor((current) => ({ ...current, from: start, index: presentationEnd(replay, start), animate: true }));
  }
  function seek(index: number) {
    const target = Math.max(0, Math.min(replay.frames.length - 1, index));
    pendingJump.current = undefined;
    segmentPassed.current = false;
    setPlaying(false);
    setJumping(false);
    setSettled(true);
    setSegment((current) => (current && target >= current.start && target < current.end ? current : undefined));
    clock.reset();
    controls.current = undefined;
    setCursor((current) => ({ index: target, from: target, epoch: current.epoch + 1, animate: false }));
  }
  function jump(index: number) {
    const target = Math.max(0, Math.min(replay.frames.length - 1, index));
    if (target === 0) {
      seek(0);
      return;
    }
    setPlaying(false);
    setSettled(true);
    clock.reset();
    setSegment((current) => (current && target >= current.start && target <= current.end ? current : undefined));
    if (target === cursor.index + 1 && controls.current) {
      animateFrom(target);
      return;
    }
    seek(target - 1);
    pendingJump.current = target;
  }
  function openMoment(index: number, endIndex?: number) {
    jump(index);
    setSegment(endIndex === undefined ? undefined : { start: index, end: endIndex });
  }
  function togglePlay() {
    if (playing) {
      controls.current?.queue.pause();
      setPlaying(false);
      setJumping(false);
      return;
    }
    if (atSegmentEnd && settled) {
      setSegment(undefined);
    }
    if (atEnd && settled) seek(0);
    controls.current?.queue.resume();
    setPlaying(true);
  }
  const pausePlayback = useCallback(() => {
    controls.current?.queue.pause();
    setPlaying(false);
  }, []);
  function startRecordingPlayback() {
    setHistoryOpen(false);
    setAnnotationsOpen(false);
    seek(0);
    setSegment(undefined);
    setPlaying(true);
  }
  const currentTurn = turns.filter((turn) => turn.index <= shownIndex).at(-1)!;
  const stopped = replay.stoppedAtRulesChange === true;
  const outcome = stopped
    ? t("replay.finished")
    : replay.winnerSeat < 0
      ? t("replay.draw")
      : t("replay.winner", { name: replay.players[replay.winnerSeat]! });

  return (
    <section
      ref={surface}
      className={`replay-player${recordingMode ? " replay-player--recording" : ""}`}
      data-idle={idle && !historyOpen && !annotationsOpen && deckSeat === undefined ? true : undefined}
      aria-label={t("replay.title")}
      style={{ "--replay-controls-inset": `${controlsInset}px` } as CSSProperties}
    >
      <ReplayRecording
        replayId={replay.id}
        finished={endingFinished}
        onStart={startRecordingPlayback}
        onStop={pausePlayback}
        onActiveChange={setRecordingMode}
      />
      <header className="replay-player__heading">
        <Button
          variant="secondary"
          size="sm"
          icon={Icons.ChevronLeft}
          onClick={onClose}
          aria-label={t("replay.back")}
          title={t("replay.back")}
        >
          <span className="replay-player__back-label">{t("replay.back")}</span>
        </Button>
        <h1>
          {replay.players[0]} <span>vs</span> {replay.players[1]}
        </h1>
        <div className="replay-player__metadata">
          <time dateTime={new Date(replay.startedAt).toISOString()}>
            {new Date(replay.startedAt).toLocaleDateString(locale)}
          </time>
          <span className="replay-player__outcome">{outcome}</span>
        </div>
      </header>
      {deckSeat !== undefined && replay.decks?.[deckSeat] ? (
        <UsedDeckDialog
          snapshot={{ ...replay.decks[deckSeat], deckId: null }}
          onCopy={onCopyDeck}
          onClose={() => setDeckSeat(undefined)}
        />
      ) : null}
      <p className="aegis-sr-only">
        {t("replay.perspective", {
          name: replay.viewerSeat === -1 ? t("friends.spectatorReplay") : replay.players[replay.viewerSeat],
        })}
      </p>
      <div className="replay-player__body">
        <div className="replay-player__board">
          <GameScreen
            key={`${cursor.epoch}-${viewerSeat}`}
            replayMode
            historyEvents={historyEvents}
            extraLogEntries={decisionLogEntries}
            replayPlayers={replay.players}
            presentationPacing={SEQUENTIAL_PACING_ENABLED ? "sequential" : "current"}
            joinOptions={{ displayName: replay.players[viewerSeat], deck: emptyDeck }}
            identityColor="Blue"
            demoConnection={connection}
            devProbe={probe}
            onExit={onClose}
          />
        </div>
        {resultVisible && !stopped ? (
          <div className="replay-result" role="status" data-tone={result.tone}>
            <strong>{t(result.titleKey)}</strong>
            <span>
              {replay.winnerSeat < 0
                ? t("replay.draw")
                : t("replay.winner", { name: replay.players[replay.winnerSeat]! })}
            </span>
            {result.reasonKey ? <p>{t(result.reasonKey)}</p> : null}
          </div>
        ) : null}
        {annotationsOpen ? (
          <ReplayAnnotationPanel
            replay={replay}
            annotations={annotations}
            index={shownIndex}
            skipThinking={skipThinking}
            shareId={shareId}
            onJump={openMoment}
            onWrite={pausePlayback}
            onClose={() => setAnnotationsOpen(false)}
          />
        ) : null}
        {historyOpen ? (
          <aside ref={history} id="replay-history" className="replay-history" aria-label={t("replay.log")}>
            <header>
              <h2>{t("replay.log")}</h2>
              <ReplayLogCopyButton
                lines={labels.map(
                  (label, index) =>
                    `${index + 1}. ${t("replay.turn")} ${replay.frames[index]!.state.turnCount} · ${[...decisionLines[index]!, label].join(" · ")}`,
                )}
              />
              <Button
                size="sm"
                variant="ghost"
                icon={Icons.X}
                aria-label={t("replay.historyClose")}
                onClick={() => {
                  setHistoryOpen(false);
                  historyToggle.current?.focus();
                }}
              />
            </header>
            <ol>
              {labels.map((label, index) => (
                <li key={index}>
                  <button
                    type="button"
                    aria-current={index === shownIndex ? "step" : undefined}
                    onClick={() => jump(index)}
                  >
                    <span className="replay-history__number">{index + 1}</span>
                    <span className="replay-history__entry">
                      <small>
                        {t("replay.turn")} {replay.frames[index]!.state.turnCount}
                      </small>
                      {decisionsByFrame[index]!.map((entry) => (
                        <ReplayHistoryDecision key={entry.id} entry={entry} expanded={index === shownIndex} />
                      ))}
                      {logLines[index] || !decisionsByFrame[index]!.length || index === labels.length - 1 ? (
                        <span>{label}</span>
                      ) : null}
                      {frameLines[index]?.effect ? <LogEffectTags effect={frameLines[index].effect} /> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </aside>
        ) : null}
      </div>
      {stopped ? (
        <p className="replay-player__notice" role="note">
          {t("replay.stoppedAtRulesChange")}
        </p>
      ) : null}
      <div className="replay-player__tools">
        <button
          ref={historyToggle}
          type="button"
          className="replay-player__tool"
          aria-label={t("replay.historyShow")}
          title={t("replay.historyShow")}
          aria-expanded={historyOpen}
          aria-controls="replay-history"
          onClick={() => {
            setAnnotationsOpen(false);
            setHistoryOpen((open) => !open);
          }}
        >
          <Icons.FileText size={20} />
        </button>
        <button
          type="button"
          className="replay-player__tool"
          aria-label={t("replayAnnotations.toggle")}
          title={t("replayAnnotations.toggle")}
          aria-expanded={annotationsOpen}
          aria-controls="replay-annotations"
          onClick={() => {
            setHistoryOpen(false);
            setAnnotationsOpen((open) => !open);
          }}
        >
          <Icons.Bookmark size={20} />
        </button>
        <button
          type="button"
          className="replay-player__tool"
          aria-label={t(controlsVisible ? "replay.controlsHide" : "replay.controlsShow")}
          title={t(controlsVisible ? "replay.controlsHide" : "replay.controlsShow")}
          aria-expanded={controlsVisible}
          aria-controls="replay-controls"
          aria-keyshortcuts="V"
          onClick={() => setControlsVisible((visible) => !visible)}
        >
          <Icons.PlayCircle size={20} />
        </button>
      </div>
      <ReplayControls visible={controlsVisible && !annotationSheet} onDockedInsetChange={setControlsInset}>
        <ReplayTimeline
          replay={replay}
          logLines={logLines}
          index={shownIndex}
          annotations={annotationEntries}
          onSeek={seek}
          onJump={openMoment}
        />
        <div className="replay-controls__row">
          <div className="replay-controls__transport">
            <button
              type="button"
              className="replay-controls__icon"
              disabled={shownIndex === 0}
              onClick={() => seek(0)}
              aria-label={t("replay.start")}
              title={t("replay.start")}
            >
              <SkipBack size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="replay-controls__icon"
              disabled={shownIndex === 0}
              onClick={() => seek(shownIndex - 1)}
              aria-label={t("replay.previous")}
              title={t("replay.previous")}
            >
              <Icons.ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="replay-controls__icon replay-controls__play"
              onClick={togglePlay}
              aria-pressed={playing}
              aria-keyshortcuts="Space"
              aria-label={t(playing ? "replay.pause" : "replay.play")}
              title={t(playing ? "replay.pause" : "replay.play")}
            >
              {playing ? <Pause size={22} aria-hidden="true" /> : <Play size={22} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="replay-controls__icon"
              disabled={atEnd}
              onClick={() => jump(shownIndex + 1)}
              aria-label={t("replay.next")}
              title={t("replay.next")}
            >
              <Icons.ChevronRight size={20} />
            </button>
            <button
              type="button"
              className="replay-controls__icon"
              disabled={atEnd}
              onClick={() => seek(replay.frames.length - 1)}
              aria-label={t("replay.end")}
              title={t("replay.end")}
            >
              <SkipForward size={18} aria-hidden="true" />
            </button>
          </div>
          <span className="replay-controls__status">
            <span className="replay-controls__time">
              {t("replay.action", { current: shownIndex + 1, total: replay.frames.length })}
            </span>
            <span
              className="replay-controls__chapter"
              role="status"
              title={atEnd && settled ? t("replay.finished") : labels[shownIndex]}
            >
              {atEnd && settled ? t("replay.finished") : labels[shownIndex]}
            </span>
          </span>
          <div className="replay-controls__end">
            {annotations.canAnnotate ? (
              <ReplayQuickAnnotate
                annotations={annotations}
                index={shownIndex}
                turn={replay.frames[shownIndex]?.state.turnCount ?? 0}
              />
            ) : null}
            <details className="replay-controls__options">
              <summary aria-label={t("replay.options")} title={t("replay.options")}>
                <Icons.Settings size={20} />
              </summary>
              <div className="replay-controls__settings">
                <div className="replay-controls__group">
                  <Switch
                    checked={skipThinking}
                    label={t("replay.skipThinking")}
                    onChange={(checked) => {
                      clock.reset();
                      setSkipThinking(checked);
                    }}
                  />
                  <label>
                    <span>{t("replay.speedShort")}</span>
                    <select
                      className="aegis-field__control"
                      aria-label={t("replay.speed")}
                      value={speed}
                      onChange={(event) => setSpeed(Number(event.target.value))}
                    >
                      {[0.5, 1, 1.5, 2, 4].map((value) => (
                        <option key={value} value={value}>
                          {value}×
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>{t("replay.turn")}</span>
                    <select
                      className="aegis-field__control"
                      aria-label={t("replay.turn")}
                      title={`${currentTurn.turn} · ${replay.players[currentTurn.seat]}`}
                      value={currentTurn.index}
                      onChange={(event) => seek(Number(event.target.value))}
                    >
                      {turns.map((turn) => (
                        <option key={turn.index} value={turn.index}>
                          {turn.turn} · {replay.players[turn.seat]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="replay-controls__group">
                  {replay.visibleHandSeats.length > 0 ? (
                    <label>
                      <span>{t("replay.hands")}</span>
                      <select
                        className="aegis-field__control"
                        aria-label={t("replay.hands")}
                        value={showHand ? "show" : "hide"}
                        onChange={(event) => {
                          seek(shownIndex);
                          setShowHand(event.target.value === "show");
                        }}
                      >
                        <option value="show">{t("replay.hand.show")}</option>
                        <option value="hide">{t("replay.hand.hide")}</option>
                      </select>
                    </label>
                  ) : null}
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={Icons.RotateCcw}
                    onClick={() => {
                      seek(shownIndex);
                      setViewerSeat((seat) => (1 - seat) as Seat);
                    }}
                  >
                    {t("replay.flip")}
                  </Button>
                  {fullscreen.supported ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={fullscreen.active ? Icons.Minimize : Icons.Maximize}
                      onClick={fullscreen.toggle}
                    >
                      {t(fullscreen.active ? "game.fullscreen.exit" : "game.fullscreen.enter")}
                    </Button>
                  ) : null}
                  {onPlayFromHere && replay.decks?.every(Boolean) ? (
                    <>
                      <ReplayPracticeButtons position={practicePosition} onPlay={onPlayFromHere} />
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={Icons.BookmarkPlus}
                        title={t("replay.saveMomentHint")}
                        disabled={practicePosition === undefined}
                        onClick={() => {
                          if (practicePosition) saveMoment(practicePosition);
                        }}
                      >
                        {t("replay.saveMoment")}
                      </Button>
                      {momentNotice?.index === shownIndex ? (
                        <span role="status">{t(momentNotice.key, { count: savedReplayPositions.limit })}</span>
                      ) : null}
                    </>
                  ) : null}
                </div>
                {replay.decks?.some(Boolean) ? (
                  <div className="replay-player__decks">
                    {replay.decks.map((deck, seat) =>
                      deck ? (
                        <button
                          key={seat}
                          type="button"
                          title={`${replay.players[seat]} · ${deck.deckName}`}
                          onClick={() => setDeckSeat(seat as Seat)}
                        >
                          <span>{replay.players[seat]}</span>
                          <strong>{deck.deckName}</strong>
                        </button>
                      ) : null,
                    )}
                  </div>
                ) : null}
              </div>
            </details>
          </div>
        </div>
      </ReplayControls>
    </section>
  );
}

function activatesOnSpace(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.closest(
      "button, summary, [role='button'], [role='switch'], [role='slider'], [role='checkbox'], input[type='checkbox'], input[type='radio']",
    ) !== null
  );
}
