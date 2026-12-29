import { CustomCardsApiError } from "@/customCards/api/CustomCardsApiError";
import { waitFor } from "@/customCards/lab/workspace/waitFor";

type Params<Result> = { work: () => Promise<Result>; signal: AbortSignal };

const TOO_MANY_REQUESTS_STATUS = 429;
const RETRY_DELAY_MS = 2_000;
const MAX_RETRIES = 10;

export async function retryWhenBusy<Result>({ work, signal }: Params<Result>): Promise<Result> {
  for (let retries = 0; ; retries += 1) {
    try {
      return await work();
    } catch (error) {
      const isBusy = error instanceof CustomCardsApiError && error.status === TOO_MANY_REQUESTS_STATUS;
      if (!isBusy || signal.aborted || retries === MAX_RETRIES) {
        throw error;
      }
      await waitFor(RETRY_DELAY_MS);
    }
  }
}
