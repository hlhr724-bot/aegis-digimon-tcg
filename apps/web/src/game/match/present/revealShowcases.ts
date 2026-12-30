import type { Dispatch, SetStateAction } from "react";
import type { Seat, ServerEvent } from "@aegis/shared";
import type { AnimationQueue, AnimationStep } from "../../animationQueue";
import { REVEAL_SHOWCASE_TOTAL_MS } from "../../timings";
import { CueTrack } from "../enums";
import { CONSEQUENCE_GATE_MAX_MS, waitForGate, type PresentationGate } from "../presentationGate";
import { runCardReveal } from "../cardReveal";

export interface RevealShowcaseCard {
  cardId: string;
  artId?: string;
  underTamer?: true;
  placedUnder?: true;
  taken?: boolean;
}

/** Cards one opponent effect revealed, held up centre-screen in the order they were revealed. */
export interface RevealShowcase {
  key: number;
  seat: Seat;
  /** The card whose effect revealed them, when the server names it. */
  sourceCardId?: string;
  cards: readonly RevealShowcaseCard[];
  /** Positions of the physical reveal occurrences in this batch. */
  eventIndices: readonly number[];
  outcome?: true;
}

function takenCards(
  event: ServerEvent,
  ownSeat: Seat | undefined,
): { seat: Seat; cards: RevealShowcaseCard[] } | undefined {
  const isTrashPlacedUnder = event.kind === "cardsMoved" && event.from === "trash" && event.placedUnder !== undefined;
  const isRevealedUnderTamer = event.kind === "cardsMoved" && Boolean(event.placedUnder?.revealedUnderTamer);
  if (
    event.kind !== "cardsMoved" ||
    (event.to !== "hand" && !isRevealedUnderTamer && !isTrashPlacedUnder) ||
    event.handAddition === "staging" ||
    event.seat === undefined ||
    event.seat === ownSeat ||
    event.cardIds === undefined ||
    event.cardIds.length === 0 ||
    event.returnedPermanents !== undefined ||
    event.from === "security"
  ) {
    return undefined;
  }
  const cards = event.cardIds.map((cardId, index) => {
    const artId = event.artIds?.[index];
    return {
      cardId,
      ...(artId ? { artId } : {}),
      taken: true,
      ...(isRevealedUnderTamer ? { underTamer: true as const } : {}),
      ...(isTrashPlacedUnder && !isRevealedUnderTamer ? { placedUnder: true as const } : {}),
    };
  });
  return { seat: event.seat, cards };
}

function returnedRest(event: ServerEvent, row: RevealShowcase): boolean {
  if (
    event.kind !== "cardsMoved" ||
    (event.to !== "deckBottom" && event.to !== "deckTop" && event.to !== "deck") ||
    event.seat !== row.seat ||
    event.cardIds === undefined ||
    event.cardIds.length === 0
  )
    return false;
  const rest = row.cards.filter((card) => !card.taken).map((card) => card.cardId);
  return event.cardIds.every((cardId) => {
    const index = rest.indexOf(cardId);
    if (index === -1) return false;
    rest.splice(index, 1);
    return true;
  });
}

function markTaken(
  row: readonly RevealShowcaseCard[],
  taken: readonly RevealShowcaseCard[],
): RevealShowcaseCard[] | undefined {
  const marked = row.map((card) => ({ ...card, taken: card.taken === true }));
  for (const card of taken) {
    const matching = marked.filter((candidate) => !candidate.taken && candidate.cardId === card.cardId);
    const match = matching.find((candidate) => candidate.artId === card.artId) ?? matching[0];
    if (match === undefined) return undefined;
    match.taken = true;
    if (card.underTamer) {
      match.underTamer = true;
    }
    if (card.placedUnder) {
      match.placedUnder = true;
    }
  }
  return marked;
}

/**
 * The opponent's reveals in one batch, grouped into one showcase per effect.
 *
 * A reveal exists to inform the other player, and a deck card turned face-up never reaches
 * the viewer's synchronized state, so the event is the only thing that can show it. The
 * viewer's own reveals are left out: when the viewer chooses among them, the decision
 * dialog already shows the same cards.
 *
 * The opponent usually picks from a reveal in a later batch, so `recentReveals` carries each
 * seat's last revealed row across batches. A public hand addition matching that row replays
 * it as an outcome row; one that matches no reveal shows the taken cards alone. The outcome
 * row stays remembered until the rest of it goes back to the deck, usually after the
 * opponent orders it in a later batch.
 */
export function revealShowcasesFromEvents(
  fresh: readonly ServerEvent[],
  ownSeat: Seat | undefined,
  nextKey: () => number,
  recentReveals: Map<Seat, RevealShowcase> = new Map(),
): RevealShowcase[] {
  const showcases: RevealShowcase[] = [];
  for (const [eventIndex, event] of fresh.entries()) {
    const previous = showcases.at(-1);
    if (previous?.outcome && returnedRest(event, previous)) {
      showcases[showcases.length - 1] = { ...previous, eventIndices: [...previous.eventIndices, eventIndex] };
      recentReveals.delete(previous.seat);
      continue;
    }
    const earlierOutcome =
      event.kind === "cardsMoved" && event.seat !== undefined ? recentReveals.get(event.seat) : undefined;
    if (earlierOutcome?.outcome && returnedRest(event, earlierOutcome)) {
      recentReveals.delete(earlierOutcome.seat);
      continue;
    }
    const taken = takenCards(event, ownSeat);
    if (taken !== undefined) {
      const last = showcases.at(-1);
      const extended = last?.outcome && last.seat === taken.seat ? markTaken(last.cards, taken.cards) : undefined;
      if (last && extended) {
        showcases[showcases.length - 1] = {
          ...last,
          cards: extended,
          eventIndices: [...last.eventIndices, eventIndex],
        };
        if (recentReveals.get(taken.seat)?.key === last.key) recentReveals.set(taken.seat, showcases.at(-1)!);
        continue;
      }
      const reveal = recentReveals.get(taken.seat);
      const outcomeRow = reveal ? markTaken(reveal.cards, taken.cards) : undefined;
      const outcome: RevealShowcase = {
        key: nextKey(),
        seat: taken.seat,
        ...(reveal && outcomeRow && reveal.sourceCardId !== undefined ? { sourceCardId: reveal.sourceCardId } : {}),
        cards: outcomeRow ?? taken.cards,
        eventIndices: [eventIndex],
        outcome: true,
      };
      if (outcomeRow) recentReveals.set(taken.seat, outcome);
      showcases.push(outcome);
      continue;
    }
    if (event.kind !== "cardRevealed" || event.seat === ownSeat) continue;
    const card = { cardId: event.cardId, ...(event.artId ? { artId: event.artId } : {}) };
    const last = showcases.at(-1);
    const reveal: RevealShowcase =
      last && !last.outcome && last.seat === event.seat && last.sourceCardId === event.sourceCardId
        ? { ...last, cards: [...last.cards, card], eventIndices: [...last.eventIndices, eventIndex] }
        : {
            key: nextKey(),
            seat: event.seat,
            ...(event.sourceCardId !== undefined ? { sourceCardId: event.sourceCardId } : {}),
            cards: [card],
            eventIndices: [eventIndex],
          };
    if (reveal.key === last?.key) showcases[showcases.length - 1] = reveal;
    else showcases.push(reveal);
    recentReveals.set(event.seat, reveal);
  }
  return showcases;
}

/**
 * One centre-stage beat per showcase. It waits for the clause that caused the reveal to be
 * read, then holds the cards long enough to read them. Like the zone showcase, it is motion
 * over information the match log also keeps, so a replay, a drained queue or a fast-forward
 * drops it.
 */
export function enqueueRevealShowcases({
  queue,
  showcases,
  causingEffectGate,
  setRevealShowcase,
  enqueue,
  completionGates,
  clearRevealShowcase,
}: {
  queue: AnimationQueue;
  showcases: readonly RevealShowcase[];
  causingEffectGate: PresentationGate | null;
  setRevealShowcase: Dispatch<SetStateAction<RevealShowcase | null>>;
  enqueue: (step: AnimationStep) => void;
  completionGates?: ReadonlyMap<number, PresentationGate>;
  clearRevealShowcase?: (key: number) => void;
}) {
  const clear =
    clearRevealShowcase ?? ((key: number) => setRevealShowcase((current) => (current?.key === key ? null : current)));
  for (const showcase of showcases)
    enqueue({
      id: `reveal-showcase-${showcase.key}`,
      track: CueTrack.CenterStage,
      onDiscard: () => {
        completionGates?.get(showcase.key)?.after?.release();
        completionGates?.get(showcase.key)?.release();
      },
      async run(context) {
        try {
          if (context.mode !== "live" || context.skipping) return;
          await waitForGate(causingEffectGate, context, CONSEQUENCE_GATE_MAX_MS, "revealShowcase/causingEffect");
          if (context.cancelled || context.skipping) return;
          completionGates?.get(showcase.key)?.after?.release();
          await runCardReveal({
            queue,
            context,
            id: `card-reveal-row-${showcase.key}`,
            duration: REVEAL_SHOWCASE_TOTAL_MS,
            show: () => setRevealShowcase(showcase),
            clear: () => clear(showcase.key),
          });
        } finally {
          completionGates?.get(showcase.key)?.after?.release();
          completionGates?.get(showcase.key)?.release();
        }
      },
    });
}
