import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomCardsApiError } from "@/customCards/api/CustomCardsApiError";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { saveCard } from "@/customCards/editor/draft/saveCard";
import { defaultCustomCardArtCrop } from "@/customCards/face/defaultCustomCardArtCrop";
import type { CardImageFailure } from "@/customCards/lab/workspace/CardImageFailure";
import { listCardsWithoutImage } from "@/customCards/lab/workspace/listCardsWithoutImage";
import { retryWhenBusy } from "@/customCards/lab/workspace/retryWhenBusy";
import { waitFor } from "@/customCards/lab/workspace/waitFor";

type Progress = { doneCount: number; totalCount: number; leftCount: number; isBusy: boolean };
type Params = {
  setId: string;
  lastCardNumbers: readonly number[];
  signal: AbortSignal;
  onProgress: (progress: Progress) => void;
};
type Result = {
  madeCount: number;
  leftCount: number;
  untriedCount: number;
  failedInARow: number;
  failures: CardImageFailure[];
};

const MAX_FAILURES_IN_A_ROW = 3;

export async function makeCardImages({ setId, lastCardNumbers, signal, onProgress }: Params): Promise<Result> {
  const { name: setName, setCode, cards } = await customCardsApi.getMySet({ setId });
  const isLast = ({ cardNumber }: { cardNumber: number }) => lastCardNumbers.includes(cardNumber);
  const queue = listCardsWithoutImage(cards).sort((first, second) => Number(isLast(first)) - Number(isLast(second)));
  const failures: CardImageFailure[] = [];
  let skippedCount = 0;
  let madeCount = 0;
  let failedInARow = 0;
  let isBusy = false;
  for (const [index, { cardNumber, facts, script, updatedAt }] of queue.entries()) {
    if (signal.aborted || failedInARow === MAX_FAILURES_IN_A_ROW) {
      break;
    }
    const progress = { doneCount: index, totalCount: queue.length, leftCount: queue.length - madeCount - skippedCount };
    onProgress({ ...progress, isBusy });
    isBusy = false;
    await waitFor(0);
    try {
      await retryWhenBusy({
        signal,
        onBusy: () => {
          isBusy = true;
          onProgress({ ...progress, isBusy });
        },
        work: () =>
          saveCard({
            setId,
            expectedUpdatedAt: updatedAt,
            facts,
            face: { setName, setCode, cardNumber, artMode: CustomCardArtMode.NONE.value },
            art: null,
            artCrop: defaultCustomCardArtCrop,
            script,
          }),
      });
      madeCount += 1;
      failedInARow = 0;
    } catch (error) {
      if (error instanceof CustomCardsApiError && error.code === CustomCardsError.CARD_CHANGED.value) {
        skippedCount += 1;
        failedInARow = 0;
        continue;
      }
      failures.push({ cardNumber, name: facts.name, error });
      failedInARow += 1;
    }
  }
  return {
    madeCount,
    leftCount: queue.length - madeCount - skippedCount,
    untriedCount: queue.length - madeCount - skippedCount - failures.length,
    failedInARow,
    failures,
  };
}
