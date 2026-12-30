import { useState } from "react";

type UsedAction = {
  isPending: boolean;
  error: unknown;
  run: (work: () => Promise<void>) => Promise<void>;
};

export function useAction(): UsedAction {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<unknown>();
  async function run(work: () => Promise<void>): Promise<void> {
    setIsPending(true);
    setError(undefined);
    try {
      await work();
    } catch (failure) {
      setError(failure);
    } finally {
      setIsPending(false);
    }
  }
  return { isPending, error, run };
}
