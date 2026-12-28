type MeasureGrandEntranceLandingParams = {
  anchor: HTMLElement;
  permanentId: string | undefined;
};

export function measureGrandEntranceLanding({ anchor, permanentId }: MeasureGrandEntranceLandingParams) {
  const board = anchor.closest(".game-board") ?? document.querySelector(".game-board");
  const slot =
    permanentId === undefined
      ? undefined
      : board?.querySelector(`[data-permanent-id="${CSS.escape(permanentId)}"] .game-card-enter > [data-state]`);
  const target = slot?.getBoundingClientRect();
  if (!target?.width) {
    return undefined;
  }
  const origin = anchor.getBoundingClientRect();
  return {
    x: target.left + target.width / 2 - origin.left,
    y: target.top + target.height / 2 - origin.top,
    width: Math.min(target.width, target.height),
    turned: target.width > target.height,
  };
}
