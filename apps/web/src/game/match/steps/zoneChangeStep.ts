import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { CueTrack } from "../enums";
import { withoutId } from "../eventLookup";
import type { PermanentBurst, ZoneShowcase } from "../../showcases";
import { CARD_BURST_PEAK_MS, SHOWCASE_TOTAL_MS, TIMINGS } from "../../timings";
import type { AnimationQueue, AnimationStep } from "../../animationQueue";
import { CONSEQUENCE_GATE_MAX_MS, waitForGate, type PresentationGate } from "../presentationGate";
import { runCardReveal, type ArrivalPresentation } from "../cardReveal";
import { waitForDeckReturnLanding, type RemovalLink } from "../removalChain";
import { runBreedingTransfer } from "../../breedingTransfer";
import { waitForPaintedAnimation } from "../../paintedAnimationClock";
import { showcaseExtraHoldMs } from "../../pacing";
import { motionPreference } from "@/design/motion/motionPreference";
import { getGrandEntranceTimings } from "@/game/grandEntrance/getGrandEntranceTimings";
import { grandEntrancePreference } from "@/game/grandEntrance/grandEntrancePreference";
import { GrandEntranceStage } from "@/game/grandEntrance/GrandEntranceStage";
import { isGrandEntrance } from "@/game/grandEntrance/isGrandEntrance";
import { waitForBoardPress } from "@/game/grandEntrance/waitForBoardPress";
import { documentHidden } from "@/game/match/environment";

/** Reveal the public card, then light its destination. Every exit returns held cards. */
export function zoneChangeStep({
  queue,
  presentationBatchRef,
  enqueuePhaseOrderRef,
  setPendingPermanentIds,
  setZoneShowcase,
  setPermanentBursts,
  key,
  showcase,
  burst,
  leadInMs = 0,
  track = CueTrack.CenterStage,
  waitFor,
  deckReturn,
  combatCompletionGate,
  presentation,
}: {
  queue: AnimationQueue;
  presentationBatchRef: MutableRefObject<{ batchId: string; stateVersion: number } | undefined>;
  enqueuePhaseOrderRef: MutableRefObject<number | undefined>;
  setPendingPermanentIds: Dispatch<SetStateAction<ReadonlySet<string>>>;
  setZoneShowcase: Dispatch<SetStateAction<ZoneShowcase | null>>;
  setPermanentBursts: Dispatch<SetStateAction<ReadonlyMap<string, PermanentBurst>>>;
  key: number;
  showcase: ZoneShowcase | null;
  burst: PermanentBurst | null;
  leadInMs?: number;
  /** Consequences wait on independent tracks so they cannot hold their own clause behind them. */
  track?: string;
  waitFor?: PresentationGate;
  /** A deck return still leaving when this arrival was caused, which it enters after. */
  deckReturn?: RemovalLink;
  combatCompletionGate?: PresentationGate;
  presentation?: ArrivalPresentation;
}): AnimationStep {
  const origin = presentationBatchRef.current && {
    ...presentationBatchRef.current,
    phaseOrder: enqueuePhaseOrderRef.current,
  };
  const clearShowcase = () => setZoneShowcase((current) => (current?.key === key ? null : current));
  function enqueueGrandStage(stage: GrandEntranceStage, durationMs: number, stageTrack: string) {
    queue.enqueue({
      id: `grand-entrance-${stage}-${key}`,
      origin,
      track: stageTrack,
      mode: "live",
      holdsBoard: false,
      blocksDecision: false,
      async run(context) {
        const dismissal = new AbortController();
        const calm = stage === GrandEntranceStage.CALM.value;
        try {
          setZoneShowcase((current) => (showcase && (calm || current?.key === key) ? { ...showcase, stage } : current));
          const finished = context.wait(durationMs);
          await (calm
            ? Promise.race([
                finished,
                waitForBoardPress({ signal: dismissal.signal, isPaused: () => context.paused === true }),
              ])
            : finished);
        } finally {
          dismissal.abort();
          clearShowcase();
        }
      },
    });
  }
  return {
    id: `zone-change-${key}`,
    ...(origin ? { origin } : {}),
    ...(burst ? { arrivingPermanentId: burst.permanentId } : {}),
    track,
    onDiscard() {
      presentation?.revealed.release();
      presentation?.landed.release();
      if (burst) setPendingPermanentIds((held) => withoutId(held, burst.permanentId));
    },
    async run(context) {
      let landingQueued = false;
      let grandLanding = false;
      try {
        const grand = showcase !== null && grandEntrancePreference.isEnabled() && isGrandEntrance(showcase.cardId);
        if (context.mode !== "live") {
          if (grand && context.mode === "drain" && motionPreference.isReduced() && !documentHidden())
            enqueueGrandStage(GrandEntranceStage.CALM.value, TIMINGS.grandEntranceCalm, CueTrack.CardReveal);
          return;
        }
        await waitForGate(waitFor, context, CONSEQUENCE_GATE_MAX_MS, "zoneChange/costClause");
        await waitForDeckReturnLanding(deckReturn, context);
        if (leadInMs > 0) await context.wait(leadInMs);
        await waitForGate(combatCompletionGate, context, CONSEQUENCE_GATE_MAX_MS, "zoneChange/paintedImpact");
        if (context.cancelled) return;
        if (showcase) {
          if (burst) setPendingPermanentIds((held) => new Set(held).add(burst.permanentId));
          const grandTimings = grand ? getGrandEntranceTimings(showcase) : undefined;
          await runCardReveal({
            queue,
            context,
            id: `card-reveal-${key}`,
            origin,
            duration: grandTimings?.total ?? SHOWCASE_TOTAL_MS + showcaseExtraHoldMs(showcase),
            ...(grand ? { waitForPress: waitForBoardPress } : {}),
            waitForPaintedExit: (revealContext) =>
              waitForPaintedAnimation(
                () =>
                  typeof document === "undefined"
                    ? null
                    : document.querySelector(`[data-showcase-key="${showcase.key}"]`),
                grand ? "grand-entrance-land" : "battle-showcase-exit",
                grandTimings?.land ?? TIMINGS.showcaseOut,
                revealContext,
              ),
            show: () => setZoneShowcase(grand ? { ...showcase, stage: GrandEntranceStage.ARRIVING.value } : showcase),
            clear: () => {
              if (!grand || context.cancelled) clearShowcase();
            },
          });
          if (grand && burst && !context.cancelled && !context.skipping) {
            grandLanding = true;
            enqueueGrandStage(GrandEntranceStage.LANDED.value, TIMINGS.grandEntranceImpact, `grandImpact-${key}`);
          } else clearShowcase();
        }
        presentation?.revealed.release();
        if (context.cancelled || !burst) return;
        if (burst.moveFromBreeding) {
          setPermanentBursts((bursts) => new Map(bursts).set(burst.permanentId, burst));
          await runBreedingTransfer(burst.permanentId, queue, context, () => {
            setPendingPermanentIds((held) => withoutId(held, burst.permanentId));
          });
          presentation?.landed.release();
          return;
        }
        // The card appears where it belongs; no synthetic centre-to-field travel.
        setPendingPermanentIds((held) => withoutId(held, burst.permanentId));
        landingQueued = true;
        const landing: PermanentBurst = grandLanding ? { ...burst, grandLanding } : burst;
        queue.enqueue({
          id: `burst-${burst.key}`,
          origin,
          track: `burst-${burst.permanentId}`,
          // A raising evolution replaces this same physical stack on the next
          // revision. Keep its card until the native arrival clock has finished.
          holdsBoard: burst.inBreeding,
          onDiscard: () => presentation?.landed.release(),
          async run(burstContext) {
            let lightOwnsCleanup = false;
            const cleanup = () =>
              setPermanentBursts((bursts) => {
                if (bursts.get(burst.permanentId)?.key !== burst.key) return bursts;
                const next = new Map(bursts);
                next.delete(burst.permanentId);
                return next;
              });
            try {
              if (burstContext.mode !== "live") return;
              setPermanentBursts((bursts) => new Map(bursts).set(burst.permanentId, landing));
              await burstContext.wait(CARD_BURST_PEAK_MS);
              await waitForPaintedAnimation(
                () =>
                  typeof document === "undefined"
                    ? null
                    : document.querySelector(`.battle-burst[data-cue-key="${burst.key}"]`),
                "battle-particle-clock",
                CARD_BURST_PEAK_MS,
                burstContext,
              );
              presentation?.landed.release();
              if (burstContext.mode === "live" && !burstContext.cancelled && !burstContext.skipping) {
                queue.enqueue({
                  id: `arrival-light-${burst.key}`,
                  origin,
                  track: `arrivalLight-${burst.key}`,
                  holdsBoard: burst.inBreeding,
                  blocksDecision: false,
                  onDiscard: cleanup,
                  async run(lightContext) {
                    try {
                      if (lightContext.mode !== "live") return;
                      await lightContext.wait(TIMINGS.cardBurst - CARD_BURST_PEAK_MS);
                      await waitForPaintedAnimation(
                        () =>
                          typeof document === "undefined"
                            ? null
                            : document.querySelector(`.battle-burst[data-cue-key="${burst.key}"]`),
                        "battle-particle-clock",
                        TIMINGS.cardBurst,
                        lightContext,
                      );
                    } finally {
                      cleanup();
                    }
                  },
                });
                lightOwnsCleanup = true;
              }
            } finally {
              presentation?.landed.release();
              if (!lightOwnsCleanup) cleanup();
            }
          },
        });
      } finally {
        if (burst?.moveFromBreeding) {
          setPermanentBursts((bursts) => {
            if (bursts.get(burst.permanentId)?.key !== burst.key) return bursts;
            const next = new Map(bursts);
            next.delete(burst.permanentId);
            return next;
          });
        }
        presentation?.revealed.release();
        if (!landingQueued) presentation?.landed.release();
        if (burst) setPendingPermanentIds((held) => withoutId(held, burst.permanentId));
      }
    },
  };
}
