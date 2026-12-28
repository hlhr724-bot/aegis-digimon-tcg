const DISMISS_KEYS = ["Enter", " ", "Escape"];

type WaitForBoardPressParams = {
  signal: AbortSignal;
  isPaused: () => boolean;
};

function isBoardPress(event: Event): boolean {
  const { target } = event;
  if (!(target instanceof Element)) {
    return false;
  }
  if (!(event instanceof KeyboardEvent)) {
    return target.closest(".game-board") !== null;
  }
  return (
    DISMISS_KEYS.includes(event.key) &&
    !event.repeat &&
    (target === document.body || target.closest(".game-board") !== null) &&
    target.closest("input, textarea, select, [contenteditable]") === null
  );
}

export function waitForBoardPress({ signal, isPaused }: WaitForBoardPressParams): Promise<void> {
  return new Promise((resolve) => {
    function handlePress(event: Event) {
      if (!isPaused() && isBoardPress(event)) {
        resolve();
      }
    }
    window.addEventListener("pointerdown", handlePress, { capture: true, signal });
    window.addEventListener("keydown", handlePress, { capture: true, signal });
  });
}
