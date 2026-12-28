import { perCardRegistries } from "#api/engine/cards/perCardRegistries";

export function clearPerCardRegistries(cardId: string): void {
  for (const registry of perCardRegistries) {
    registry.delete(cardId);
  }
}
