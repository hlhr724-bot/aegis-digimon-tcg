/* Recent narration combines the effect clause and its card panel when they describe
   the same moment. The animation queue publishes each item at the correct beat;
   useMatchCues expires it independently while subsequent actions continue. */

import { NOTICE_LIFETIME_MS, type MatchNotice } from "./notices";
import { pushSidePanel, SIDE_PANEL_LIFETIME_MS, type SidePanel } from "./sidePanels";
import { Side } from "./side";

/**
 * Where an item is presented. The board reads in two columns, split by what a moment is
 * rather than by whose moment it is: a clause to read on the left, the cards a moment
 * moved on the right. Both players' moments share both columns, so the eye always looks
 * in the same place for the same kind of thing. A portrait phone folds them into one
 * centred slot, because two columns on a 390px screen put a moment on the hand or on the
 * field being read.
 */
export type NarrationSlot = "narration" | "narration-text" | "narration-cards";

export interface NarrationItem {
  id: string;
  side: Side;
  /** The server batch this moment belongs to. */
  batchId: string;
  /** The card the moment is about, when both halves can name the same one. */
  source?: string;
  /** When the item was presented, which is when its reading clock started. */
  createdAt: number;
  /** Reading stops here while a decision is open; the occurrence stays on screen. */
  pausedAt?: number;
  /** Overrides the reading time the item's halves would earn. Set where the layout reads slower. */
  lifetimeMs?: number;
  /** A later effect's clause has taken the screen: this one stays in the recent stack until its clock ends. */
  superseded?: boolean;
  panel?: SidePanel;
  notice?: MatchNotice;
}

/**
 * How often a presented item's clock is checked. It is sliced rather than waited out
 * in one go so a decision the viewer has to answer can stop the clock where it is and
 * give the rest of the reading time back on release.
 */
export const NARRATION_TICK_MS = 120;

/**
 * How many recent moments a scrollable column holds on both desktop and phone. The visual
 * height is capped separately, so an effect beyond the two visible notices stays available
 * by scrolling. Expiry and this bound keep the recent queue from growing indefinitely.
 */
export const NARRATION_QUEUE_LIMIT = 6;

/**
 * How much longer a moment reads on the phone's folded slot. The same clause is set in a
 * caption size there, competing with the board underneath it, so the desktop's clock is
 * not enough time to read it. The band also has to be noticed before it can be read —
 * it sits over the opponent's field rather than in the reader's own line of sight — so
 * the clock covers finding it as well as reading it.
 */
export const TOUCH_NARRATION_LIFETIME_SCALE = 2.4;

/**
 * A refused action answers the viewer's own tap, so it is shown at once and never
 * waits behind a queue the viewer is trying to act on.
 */
export function isQueuedNotice(notice: MatchNotice): boolean {
  return notice.body.variant !== "rejection" && notice.body.variant !== "timeWarning";
}

/** The card a notice is about, when it names one. */
export function noticeSourceCardId(notice: MatchNotice): string | undefined {
  const { body } = notice;
  if (body.variant === "effect" || body.variant === "keyword" || body.variant === "stackStrip") return body.cardId;
  // A deletion that took several permanents is about the effect, not about any one of
  // them, so it names a source only when it took exactly one.
  if (body.variant === "deletion") return body.cards.length === 1 ? body.cards[0]?.cardId : undefined;
  return undefined;
}

/**
 * The card a panel is about. Only a panel listing exactly one card names a source: a
 * panel of four revealed cards is about the effect, not about any one of them, and
 * folding a clause into it would claim a card it never named.
 */
export function panelSourceCardId(panel: SidePanel): string | undefined {
  return panel.cards.length === 1 ? panel.cards[0]?.cardId : undefined;
}

/** How long an item gets to be read. An item carrying both halves gets the longer clock. */
export function narrationReadingTime(item: Pick<NarrationItem, "panel" | "notice" | "lifetimeMs">): number {
  if (item.lifetimeMs !== undefined) return item.lifetimeMs;
  return Math.max(item.notice ? NOTICE_LIFETIME_MS : 0, item.panel ? SIDE_PANEL_LIFETIME_MS : 0);
}

/** Milliseconds left on a presented item's clock, never negative. */
export function narrationRemaining(item: NarrationItem, nowMs: number): number {
  return Math.max(0, item.createdAt + narrationReadingTime(item) - Math.min(nowMs, item.pausedAt ?? nowMs));
}

/** Pause each existing reading clock once, including across consecutive questions. */
export function pauseNarration(
  items: ReadonlyMap<string, NarrationItem>,
  nowMs: number,
): ReadonlyMap<string, NarrationItem> {
  if ([...items.values()].every((item) => item.pausedAt !== undefined)) return items;
  return new Map(
    [...items].map(([id, item]) => [id, item.pausedAt === undefined ? { ...item, pausedAt: nowMs } : item]),
  );
}

/** Return the time spent answering without changing IDs, order, or effect provenance. */
export function resumeNarration(
  items: ReadonlyMap<string, NarrationItem>,
  nowMs: number,
): ReadonlyMap<string, NarrationItem> {
  if ([...items.values()].every((item) => item.pausedAt === undefined)) return items;
  return new Map(
    [...items].map(([id, item]) => {
      if (item.pausedAt === undefined) return [id, item];
      const { pausedAt, ...running } = item;
      return [id, { ...running, createdAt: item.createdAt + Math.max(0, nowMs - pausedAt) }];
    }),
  );
}

/**
 * A notice that names cards rather than reading as a sentence. It belongs with the card
 * lists on the right, not with the clauses on the left.
 */
export function isCardListNotice(notice: MatchNotice): boolean {
  return notice.body.variant === "deletion";
}

/**
 * The deletion call-out as the panel it always was.
 *
 * It is a title over a list of cards, which is the side panel's whole definition, and the
 * two are read out of the same column — often in the same batch, "Deleted" directly above
 * "Trashed cards". Drawn as a notice it wore the notice's frame instead: a different
 * background, a different radius and a caption where the panel has a header, so one moment
 * looked like two systems. It is built here rather than drawn twice, so there is one panel
 * component and no second copy of its styling to keep in step.
 */
export function deletionPanel(notice: MatchNotice): SidePanel | undefined {
  if (notice.body.variant !== "deletion") return undefined;
  return {
    id: notice.id,
    titleKey: "notice.deletion",
    side: notice.side,
    cards: notice.body.cards.map((card, index) => ({
      cardId: card.cardId,
      ...(card.artId ? { artId: card.artId } : {}),
      badge: index + 1,
    })),
    // Nothing ordered them: an effect that took three permanents took them at once.
    ordered: false,
    createdAt: notice.createdAt,
  };
}

/**
 * Every column this item appears in. A moment carrying both a clause and the cards it
 * moved is read in both: the clause on the left, the list on the right.
 */
export function narrationSlots(item: Pick<NarrationItem, "panel" | "notice">, collapsed: boolean): NarrationSlot[] {
  if (collapsed) return ["narration"];
  const slots: NarrationSlot[] = [];
  if (item.notice && !isCardListNotice(item.notice)) slots.push("narration-text");
  if (item.panel || (item.notice && isCardListNotice(item.notice))) slots.push("narration-cards");
  return slots;
}

/** The column an item leads with, for callers that only need one. */
export function narrationSlot(item: Pick<NarrationItem, "panel" | "notice">, collapsed: boolean): NarrationSlot {
  return narrationSlots(item, collapsed)[0] ?? (collapsed ? "narration" : "narration-text");
}

/**
 * The presented items after `shown` arrives, with every column it lands in trimmed to
 * `limit`.
 *
 * A column is a FIFO of its own, so the item pushed out is the oldest one **in the same
 * column**. One cap shared across the whole screen let a card list evict the clause that
 * explained it; folded into the phone's single slot, everything queues together again.
 */
/** Every column trimmed to `limit`, oldest first. */
export function trimNarration(
  items: ReadonlyMap<string, NarrationItem>,
  limit: number,
  collapsed: boolean,
): Map<string, NarrationItem> {
  const next = new Map(items);
  const slots = new Set([...next.values()].flatMap((item) => narrationSlots(item, collapsed)));
  for (const slot of slots) {
    const inSlot = [...next.values()].filter((item) => narrationSlots(item, collapsed).includes(slot));
    for (const evicted of inSlot.slice(0, Math.max(0, inSlot.length - limit))) next.delete(evicted.id);
  }
  return next;
}

export function pushNarrationItem(
  items: ReadonlyMap<string, NarrationItem>,
  shown: NarrationItem,
  limit: number,
  collapsed: boolean,
): Map<string, NarrationItem> {
  const sameDiscard = shown.panel?.titleKey === "panel.trashedDigivolutionCards" && shown.panel.resolutionId;
  const kept = sameDiscard
    ? [...items].filter(([, item]) => item.panel?.resolutionId !== sameDiscard || item.side !== shown.side)
    : [...items];
  const next = new Map([...kept, [shown.id, shown] as const]);
  for (const slot of narrationSlots(shown, collapsed)) {
    const inSlot = [...next.values()].filter((item) => narrationSlots(item, collapsed).includes(slot));
    for (const evicted of inSlot.slice(0, Math.max(0, inSlot.length - limit))) next.delete(evicted.id);
  }
  return next;
}

/** The most earlier clauses a stack keeps under the one resolving now. */
export const STACKED_CLAUSE_LIMIT = NARRATION_QUEUE_LIMIT - 1;

/**
 * The presented items once a new effect clause is about to take the screen. Paced effects
 * show one clause at a time, so every earlier clause steps aside: with no `stackMs` it goes
 * at once; otherwise it stays in the recent stack until `stackMs` after it appeared, and only the newest
 * {@link STACKED_CLAUSE_LIMIT} stay.
 */
export function supersedeEffectClauses(
  items: ReadonlyMap<string, NarrationItem>,
  nowMs: number,
  stackMs: number,
): ReadonlyMap<string, NarrationItem> {
  const clauses = [...items.values()].filter((item) => item.notice?.body.variant === "effect");
  if (clauses.length === 0) return items;
  const stacked = clauses
    .filter((item) => (item.pausedAt ?? nowMs) - item.createdAt < stackMs)
    .slice(-STACKED_CLAUSE_LIMIT);
  const next = new Map(items);
  for (const item of clauses) {
    if (!stacked.includes(item)) next.delete(item.id);
    else if (!item.superseded)
      next.set(item.id, {
        ...item,
        superseded: true,
        lifetimeMs: Math.min(narrationReadingTime(item), stackMs),
      });
  }
  return next;
}

/**
 * A resolving effect clause already names its own Recovery. The server also emits the
 * dedicated `securityRecovered` event so the client can animate the hidden card movement;
 * keeping both notices would print the same Recovery twice. Consume that mechanical notice
 * only when the latest clause for the same side names the exact amount.
 */
function withoutRestatedRecovery(notices: readonly MatchNotice[]): MatchNotice[] {
  const latestEffectBySide = new Map<Side, string>();
  return notices.filter((notice) => {
    if (notice.body.variant === "effect") {
      latestEffectBySide.set(notice.side, notice.body.description ?? "");
      return true;
    }
    if (notice.body.variant !== "recovery") return true;
    const description = latestEffectBySide.get(notice.side);
    if (description === undefined) return true;
    const namesRecovery = new RegExp(`\\bRecovery\\s*\\+\\s*${notice.body.amount}(?!\\d)`, "i").test(description);
    if (!namesRecovery) return true;
    latestEffectBySide.delete(notice.side);
    return false;
  });
}

/**
 * The items one server batch earns, in the order they are presented.
 *
 * A panel and a notice of the same side about the same card are one moment, and the
 * notice is the half that carries the clause, so anything with a clause is read out
 * before a bare list of cards: the explanation, then what it did. Cards moved by one
 * effect merge into a single panel first, on `sidePanelMergeWindow`, so "your opponent
 * trashes 3 cards" stays one item rather than three.
 */
export function buildNarrationItems({
  batchId,
  notices,
  panels,
  nowMs,
  nextId,
  mergeWindowMs,
}: {
  batchId: string;
  notices: readonly MatchNotice[];
  panels: readonly SidePanel[];
  nowMs: number;
  nextId: () => string;
  mergeWindowMs?: number;
}): NarrationItem[] {
  const distinctNotices = withoutRestatedRecovery(notices);
  const merged = panels.reduce<readonly SidePanel[]>((stack, panel) => pushSidePanel(stack, panel, mergeWindowMs), []);
  const items: NarrationItem[] = merged.map((panel) => {
    const source = panelSourceCardId(panel);
    return {
      id: nextId(),
      side: panel.side,
      batchId,
      ...(source ? { source } : {}),
      createdAt: nowMs,
      panel,
    };
  });
  for (const notice of distinctNotices) {
    if (!isQueuedNotice(notice)) continue;
    const source = noticeSourceCardId(notice);
    const host = source
      ? items.find((item) => item.notice === undefined && item.side === notice.side && item.source === source)
      : undefined;
    if (host) {
      host.notice = notice;
      continue;
    }
    items.push({
      id: nextId(),
      side: notice.side,
      batchId,
      ...(source ? { source } : {}),
      createdAt: nowMs,
      notice,
    });
  }
  // Stable, so the order inside each group is still the order the batch named them in.
  return [...items.filter((item) => item.notice !== undefined), ...items.filter((item) => item.notice === undefined)];
}
