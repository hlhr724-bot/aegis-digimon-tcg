import type { MatchReplay } from "@aegis/shared";
import { getReplayFrameCards } from "@/replays/practice/getReplayFrameCards";

export type ReplayCardIdentity = { card: string; artId: string; seat: number | undefined };

export type ReplayCardTimeline = {
  identities: ReadonlyMap<string, ReplayCardIdentity>;
  appearances: readonly (readonly string[])[];
};

const timelines = new WeakMap<MatchReplay, ReplayCardTimeline>();

export function getReplayCardTimeline(replay: MatchReplay): ReplayCardTimeline {
  const cached = timelines.get(replay);
  if (cached) return cached;
  const identities = new Map<string, ReplayCardIdentity>();
  replay.hiddenCards?.forEach(({ cards }, seat) => {
    for (const { instanceId, cardId, artId } of cards) identities.set(instanceId, { card: cardId, artId, seat });
  });
  const appearances: string[][] = [];
  let visible = new Set<string>();
  for (const frame of replay.frames) {
    for (const event of frame.events) {
      if (event.kind !== "cardsMoved") continue;
      event.instanceIds.forEach((instanceId, position) => {
        const card = event.cardIds?.[position];
        const known = identities.get(instanceId);
        const artId = event.artIds?.[position] ?? known?.artId ?? "";
        if (card) identities.set(instanceId, { card, artId, seat: known?.seat ?? event.fromSeat ?? event.seat });
      });
    }
    const shown = new Set<string>();
    for (const { instanceId, cardId, artId = "", ownerSeat } of getReplayFrameCards(frame)) {
      if (!instanceId) continue;
      shown.add(instanceId);
      const seat = ownerSeat ?? identities.get(instanceId)?.seat;
      if (cardId) identities.set(instanceId, { card: cardId, artId, seat });
    }
    appearances.push([...shown].filter((instanceId) => !visible.has(instanceId)));
    visible = shown;
  }
  const timeline = { identities, appearances };
  timelines.set(replay, timeline);
  return timeline;
}
