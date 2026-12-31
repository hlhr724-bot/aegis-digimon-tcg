import type { LeafRole } from "#api/customCards/suggestion/LeafRole";

export type SlotMeanings = ReadonlyMap<string, ReadonlyMap<string, number>>;

export interface MeaningfulLeaf {
  path: string;
  effect: string;
  meaning: string;
  actionMeaning: string;
  role: LeafRole;
  position: string;
  alternative: string;
  value: string | number;
  sign: 1 | -1;
  follows?: string;
  repeats?: string;
  carries?: string;
}
