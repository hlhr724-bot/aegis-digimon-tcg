import type { StoredPackCard } from "@/packOpening/BoosterProgress";

export interface BoosterBinder {
  id: string;
  name: string;
  setId: string;
  cards: StoredPackCard[];
}

export const BOOSTER_BINDERS_KEY = "aegis:booster-binders:v1";
export const BOOSTER_BINDER_NAME_MAX = 60;
