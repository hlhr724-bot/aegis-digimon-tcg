import { useCallback, useEffect, useRef, useState } from "react";

type RequestState<Value> = { value?: Value; error?: unknown; isLoading: boolean };

type UsedRequest<Value> = RequestState<Value> & {
  reload: () => Promise<void>;
  replace: (value: Value) => void;
};

export function useRequest<Value>(load: () => Promise<Value>): UsedRequest<Value> {
  const [state, setState] = useState<RequestState<Value>>({ isLoading: true });
  const latestRequest = useRef(0);
  const replace = useCallback((value: Value) => {
    latestRequest.current += 1;
    setState({ value, isLoading: false });
  }, []);
  const reload = useCallback(async () => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    setState(({ value }) => ({ value, isLoading: true }));
    try {
      const value = await load();
      if (request === latestRequest.current) {
        setState({ value, isLoading: false });
      }
    } catch (error) {
      if (request === latestRequest.current) {
        setState(({ value }) => ({ value, error, isLoading: false }));
      }
    }
  }, [load]);
  useEffect(() => {
    void reload();
    return () => {
      latestRequest.current += 1;
    };
  }, [reload]);
  return { ...state, reload, replace };
}
