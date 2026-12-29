import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { saveCard } from "@/customCards/editor/draft/saveCard";
import { defaultCustomCardArtCrop } from "@/customCards/face/defaultCustomCardArtCrop";
import type { CardImageFailure } from "@/customCards/lab/workspace/CardImageFailure";
import { listCardsWithoutImage } from "@/customCards/lab/workspace/listCardsWithoutImage";
import { retryWhenBusy } from "@/customCards/lab/workspace/retryWhenBusy";
import { waitFor } from "@/customCards/lab/workspace/waitFor";

type Progress = { doneCount: number; totalCount: number; leftCount: number };
type Params = {
  setId: string;
  lastCardNumbers: readonly number[];
  signal: AbortSignal;
  onProgress: (progress: Progress) => void;
};
type Result = { madeCount: number; leftCount: number; failures: CardImageFailure[] };

const MAX_FAILURES_IN_A_ROW = 3;

export async function makeCardImages({ setId, lastCardNumbers, signal, onProgress }: Params): Promise<Result> {
  const { name: setName, setCode, cards } = await customCardsApi.getMySet({ setId });
  const isLast = ({ cardNumber }: { cardNumber: number }) => lastCardNumbers.includes(cardNumber);
  const queue = listCardsWithoutImage(cards).sort((first, second) => Number(isLast(first)) - Number(isLast(second)));
  const failures: CardImageFailure[] = [];
  let madeCount = 0;
  let failuresInARow = 0;
  for (const [index, { cardNumber, facts, script }] of queue.entries()) {
    if (signal.aborted || failuresInARow === MAX_FAILURES_IN_A_ROW) {
      break;
    }
    onProgress({ doneCount: index, totalCount: queue.length, leftCount: queue.length - madeCount });
    await waitFor(0);
    try {
      await retryWhenBusy({
        signal,
        work: () =>
          saveCard({
            setId,
            facts,
            face: { setName, setCode, cardNumber, artMode: CustomCardArtMode.NONE.value },
            art: null,
            artCrop: defaultCustomCardArtCrop,
            script,
          }),
      });
      madeCount += 1;
      failuresInARow = 0;
    } catch (error) {
      failures.push({ cardNumber, name: facts.name, error });
      failuresInARow += 1;
    }
  }
  return { madeCount, leftCount: queue.length - madeCount, failures };
}
