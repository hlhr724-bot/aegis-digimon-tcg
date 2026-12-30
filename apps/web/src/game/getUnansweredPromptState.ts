import { UnansweredPromptState } from "@/diagnostics/UnansweredPromptState";

const PROMPT_SELECTOR = ".board-prompt, .effect-prompt-family";
const BOARD_VIEW_SELECTOR = ".decision-board-return";

type GetUnansweredPromptStateParams = { received: boolean; heldByAnimation: boolean };

function isDisplayed(element: Element): boolean {
  const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
  return (
    width > 0 &&
    height > 0 &&
    right > 0 &&
    bottom > 0 &&
    left < window.innerWidth &&
    top < window.innerHeight &&
    (typeof element.checkVisibility !== "function" ||
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
  );
}

function isReachable(element: Element): boolean {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  const x = (Math.max(left, 0) + Math.min(right, window.innerWidth)) / 2;
  const y = (Math.max(top, 0) + Math.min(bottom, window.innerHeight)) / 2;
  return element.contains(document.elementFromPoint(x, y));
}

export function getUnansweredPromptState({
  received,
  heldByAnimation,
}: GetUnansweredPromptStateParams): UnansweredPromptState {
  if (!received) {
    return UnansweredPromptState.NOT_RECEIVED.value;
  }
  if (heldByAnimation) {
    return UnansweredPromptState.HELD_BY_ANIMATION.value;
  }
  if ([...document.querySelectorAll(BOARD_VIEW_SELECTOR)].some(isDisplayed)) {
    return UnansweredPromptState.BOARD_VIEW.value;
  }
  const displayed = [...document.querySelectorAll(PROMPT_SELECTOR)].filter(isDisplayed);
  if (displayed.length === 0) {
    return UnansweredPromptState.OFF_SCREEN.value;
  }
  return displayed.some(isReachable) ? UnansweredPromptState.VISIBLE.value : UnansweredPromptState.COVERED.value;
}
