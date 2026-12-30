import { useEffect } from "react";
import type { CustomQueueWaitingResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { useRequest } from "@/customCards/lab/shared/useRequest";

const REFRESH_MS = 10_000;

export function useQueueWaiting(): CustomQueueWaitingResponse | undefined {
  const { value, error, reload } = useRequest(customCardsApi.getQueueWaiting);
  useEffect(() => {
    const intervalId = window.setInterval(() => void reload(), REFRESH_MS);
    return () => window.clearInterval(intervalId);
  }, [reload]);
  return error ? undefined : value;
}
