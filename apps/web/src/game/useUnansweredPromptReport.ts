import { useEffect, useRef } from "react";
import { webSentry } from "@/diagnostics/webSentry";
import { getUnansweredPromptState } from "@/game/getUnansweredPromptState";

const UNANSWERED_PROMPT_MS = 30_000;

type UseUnansweredPromptReportParams = {
  prompt: { decisionId: string; kind: string } | undefined;
  received: boolean;
  heldByAnimation: boolean;
  roomId?: string;
  matchId?: string;
};

export function useUnansweredPromptReport(params: UseUnansweredPromptReportParams): void {
  const latestRef = useRef(params);
  latestRef.current = params;
  const decisionId = params.prompt?.decisionId;
  useEffect(() => {
    if (decisionId === undefined) {
      return;
    }
    const timer = setTimeout(() => {
      const { prompt, received, heldByAnimation, roomId, matchId } = latestRef.current;
      if (!prompt || document.hidden) {
        return;
      }
      webSentry.promptUnanswered({
        kind: prompt.kind,
        state: getUnansweredPromptState({ received, heldByAnimation }),
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        roomId,
        matchId,
      });
    }, UNANSWERED_PROMPT_MS);
    return () => clearTimeout(timer);
  }, [decisionId]);
}
