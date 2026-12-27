import { OPENING_HAND_SIZE } from "#shared/rules/OPENING_HAND_SIZE";

export function isOpeningHand(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) && value.length === OPENING_HAND_SIZE && value.every((cardId) => typeof cardId === "string")
  );
}
