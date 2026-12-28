import type { AnimationQueue, AnimationStepContext } from "../animationQueue";
import { CueTrack } from "./enums";
import { createPresentationGate, type PresentationGate } from "./presentationGate";

/** The two handoffs owned by an arrival, also retained across server batches. */
export interface ArrivalPresentation {
  revealed: PresentationGate;
  landed: PresentationGate;
}

export function createArrivalPresentation(): ArrivalPresentation {
  return { revealed: createPresentationGate(), landed: createPresentationGate() };
}

/** A queue-owned beat has no wall-clock deadline: playback pause freezes its handoff too. */
export async function waitForPresentation(gate: PresentationGate | undefined, context: AnimationStepContext) {
  while (gate && !gate.open && context.mode === "live" && !context.cancelled && !context.skipping)
    await context.wait(16);
}

/**
 * Acquire the single card reveal after the caller's causal gates have opened. Waiting
 * for those gates on this shared track would block the clause that releases them.
 * The caller retains ownership of cancellation, including a replacing security cue.
 */
export async function runCardReveal({
  queue,
  context,
  id,
  duration,
  origin,
  show,
  clear,
  waitForPaintedExit,
  waitForPress,
}: {
  queue: AnimationQueue;
  context: AnimationStepContext;
  id: string;
  duration: number;
  origin?: { batchId: string; stateVersion: number; phaseOrder?: number };
  show: () => void;
  clear: () => void;
  /** A mounted arrival owns its native exit before the field handoff opens. */
  waitForPaintedExit?: (context: AnimationStepContext) => Promise<void>;
  waitForPress?: (params: { signal: AbortSignal; isPaused: () => boolean }) => Promise<void>;
}) {
  const finished = createPresentationGate();
  if (context.mode !== "live" || context.cancelled || context.skipping) return;
  queue.enqueue({
    id,
    origin,
    track: CueTrack.CardReveal,
    onDiscard: () => finished.release(),
    async run(revealContext) {
      let removeCancellation = () => {};
      const revealed = new AbortController();
      let pressed = false;
      try {
        if (revealContext.mode !== "live" || context.cancelled || context.skipping) return;
        const cancelled = new Promise<void>((resolve) => {
          const signal = context.signal;
          if (signal?.aborted) resolve();
          else if (signal) {
            const onAbort = () => resolve();
            signal.addEventListener("abort", onAbort, { once: true });
            removeCancellation = () => signal.removeEventListener("abort", onAbort);
          }
        });
        const press = waitForPress?.({
          signal: revealed.signal,
          isPaused: () => revealContext.paused === true,
        }).then(() => {
          pressed = true;
        });
        const interruptions = press ? [cancelled, press] : [cancelled];
        show();
        // One wait shares CSS's full clock. Repeated short waits accumulate browser
        // scheduling delay and can leave the field empty after the art has exited.
        await Promise.race([revealContext.wait(duration), ...interruptions]);
        if (waitForPaintedExit && !pressed && !context.cancelled && !context.skipping)
          await Promise.race([waitForPaintedExit(revealContext), ...interruptions]);
      } finally {
        removeCancellation();
        revealed.abort();
        clear();
        finished.release();
      }
    },
  });
  try {
    await waitForPresentation(finished, context);
  } finally {
    clear();
  }
}
