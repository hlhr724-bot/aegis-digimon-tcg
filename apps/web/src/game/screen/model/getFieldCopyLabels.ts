import type { PlayerState } from "@aegis/shared/schema/PlayerState";

export function getFieldCopyLabels(players: readonly PlayerState[]): Map<string, string> {
  const idsByCard = new Map<string, string[]>();
  for (const player of players) {
    for (const permanent of [...player.battleArea, player.breeding]) {
      const cardId = permanent?.topCard?.cardId;
      if (permanent && cardId) {
        idsByCard.set(cardId, [...(idsByCard.get(cardId) ?? []), permanent.permanentId]);
      }
    }
  }
  return new Map(
    [...idsByCard.values()]
      .filter((permanentIds) => permanentIds.length > 1)
      .flatMap((permanentIds) =>
        permanentIds.map((permanentId, index): [string, string] => [permanentId, `#${index + 1}`]),
      ),
  );
}
