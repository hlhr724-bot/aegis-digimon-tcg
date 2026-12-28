type WaitForBoardPressParams = {
  signal: AbortSignal;
  isPaused: () => boolean;
};

export function waitForBoardPress({ signal, isPaused }: WaitForBoardPressParams): Promise<void> {
  return new Promise((resolve) => {
    function handlePress(event: Event) {
      if (!isPaused() && event.target instanceof Element && event.target.closest(".game-board")) {
        resolve();
      }
    }
    window.addEventListener("pointerdown", handlePress, { capture: true, signal });
    window.addEventListener("keydown", handlePress, { capture: true, signal });
  });
}
