import { BOOSTER_BINDERS_KEY, type BoosterBinder } from "@/packOpening/binders/BoosterBinder";

export function saveBoosterBinders(binders: readonly BoosterBinder[]): boolean {
  try {
    localStorage.setItem(BOOSTER_BINDERS_KEY, JSON.stringify(binders));
    return true;
  } catch {
    return false;
  }
}
