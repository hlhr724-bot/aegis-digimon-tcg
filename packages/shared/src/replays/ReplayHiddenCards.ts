import type { Zone } from "#shared/schema/enums";

export type ReplayHiddenZone = Zone.Deck | Zone.EggDeck | Zone.Security;

export type ReplayHiddenCard = { instanceId: string; cardId: string; artId: string };

export type ReplayHiddenChange = { frame: number } & Partial<Record<ReplayHiddenZone, number[]>>;

export type ReplayHiddenCards = { cards: ReplayHiddenCard[]; changes: ReplayHiddenChange[] };
