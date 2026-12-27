import { useEffect, useRef } from "react";

const ALTERNATE_TITLE_MS = 1000;

type TitleAlertParams = {
  isMyTurn: boolean;
  promptKey: string | undefined;
  enabled: boolean;
  text: string;
};

function isPageFocused(): boolean {
  return !document.hidden && document.hasFocus();
}

export function useTitleAlert({ isMyTurn, promptKey, enabled, text }: TitleAlertParams): void {
  const needKey = isMyTurn ? "turn" : promptKey;
  const previousRef = useRef(needKey);
  useEffect(() => {
    const opened = needKey !== undefined && needKey !== previousRef.current;
    previousRef.current = needKey;
    if (!opened || !enabled || isPageFocused()) {
      return;
    }
    const originalTitle = document.title;
    const interval = window.setInterval(() => {
      document.title = document.title === text ? originalTitle : text;
    }, ALTERNATE_TITLE_MS);
    const stop = () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", stopWhenFocused);
      document.removeEventListener("visibilitychange", stopWhenFocused);
      document.title = originalTitle;
    };
    const stopWhenFocused = () => {
      if (isPageFocused()) {
        stop();
      }
    };
    window.addEventListener("focus", stopWhenFocused);
    document.addEventListener("visibilitychange", stopWhenFocused);
    return stop;
  }, [needKey, enabled, text]);
}
