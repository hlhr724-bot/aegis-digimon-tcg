export function findFieldPermanent(board: HTMLElement, permanentId: string): HTMLElement | undefined {
  return [...board.querySelectorAll<HTMLElement>(".game-permanent")].find(
    (permanent) => permanent.dataset.permanentId === permanentId,
  );
}
