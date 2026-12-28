import { BOOSTER_BINDERS_KEY, type BoosterBinder } from "@/packOpening/binders/BoosterBinder";

function isBoosterBinder(value: unknown): value is BoosterBinder {
  if (!value || typeof value !== "object") {
    return false;
  }
  const binder = value as Partial<BoosterBinder>;
  return (
    typeof binder.id === "string" &&
    typeof binder.name === "string" &&
    typeof binder.setId === "string" &&
    Array.isArray(binder.cards) &&
    binder.cards.every(
      (card: unknown) =>
        typeof card === "object" &&
        card !== null &&
        "cardId" in card &&
        typeof card.cardId === "string" &&
        (!("artId" in card) || card.artId === undefined || typeof card.artId === "string"),
    )
  );
}

export function readBoosterBinders(): BoosterBinder[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(BOOSTER_BINDERS_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter(isBoosterBinder) : [];
  } catch {
    return [];
  }
}
