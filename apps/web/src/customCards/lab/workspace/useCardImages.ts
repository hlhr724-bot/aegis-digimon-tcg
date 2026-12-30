import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CardImageFailure } from "@/customCards/lab/workspace/CardImageFailure";
import { makeCardImages } from "@/customCards/lab/workspace/makeCardImages";

type Params = {
  setId: string;
  onReload: () => Promise<void>;
  onFinished: (madeCount: number) => void;
};
type State = {
  isRunning: boolean;
  doneCount: number;
  totalCount: number;
  leftCount: number;
  madeCount: number;
  untriedCount: number;
  failedInARow: number;
  isBusy: boolean;
  failures: CardImageFailure[];
  error?: unknown;
};

const STARTED: State = {
  isRunning: true,
  doneCount: 0,
  totalCount: 0,
  leftCount: 0,
  madeCount: 0,
  untriedCount: 0,
  failedInARow: 0,
  isBusy: false,
  failures: [],
};

export function useCardImages({ setId, onReload, onFinished }: Params): State & { retry: () => void } {
  const [state, setState] = useState<State>(STARTED);
  const controllerRef = useRef<AbortController>(undefined);
  const madeCountRef = useRef(0);
  const latestCallbacks = useRef({ onReload, onFinished });

  useLayoutEffect(() => {
    latestCallbacks.current = { onReload, onFinished };
  }, [onReload, onFinished]);

  const run = useCallback(
    async (lastCardNumbers: readonly number[]) => {
      const controller = new AbortController();
      const { signal } = controller;
      controllerRef.current = controller;
      setState(STARTED);
      try {
        const { madeCount, ...result } = await makeCardImages({
          setId,
          lastCardNumbers,
          signal,
          onProgress: (progress) => setState((current) => (signal.aborted ? current : { ...current, ...progress })),
        });
        madeCountRef.current += madeCount;
        if (madeCount > 0 || !signal.aborted) {
          await latestCallbacks.current.onReload();
        }
        if (signal.aborted) {
          return;
        }
        if (result.leftCount === 0) {
          latestCallbacks.current.onFinished(madeCountRef.current);
          return;
        }
        setState({ ...STARTED, isRunning: false, madeCount: madeCountRef.current, ...result });
      } catch (error) {
        if (!signal.aborted) {
          setState({ ...STARTED, isRunning: false, error });
        }
      }
    },
    [setId],
  );

  useEffect(() => {
    void run([]);
    return () => controllerRef.current?.abort();
  }, [run]);

  return { ...state, retry: () => void run(state.failures.map(({ cardNumber }) => cardNumber)) };
}
