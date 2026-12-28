import { useEffect, useRef, useState } from "react";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type {
  CustomScriptSuggestion,
  SuggestCustomScriptRequest,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { AccountApiError } from "@/account/client";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";

type Params = {
  setId: string;
  facts: CustomCardFacts;
  isEnabled: boolean;
  onSuggestion: (suggestion: CustomScriptSuggestion) => void;
};

export type UsedScriptSuggestion = {
  suggestion?: CustomScriptSuggestion;
  status: SuggestionStatus;
  retry: () => void;
};

type Answer = { textKey: string; suggestion: CustomScriptSuggestion };
type Failure = { textKey: string; status: SuggestionStatus };

const TYPING_PAUSE_MS = 600;
const REQUEST_INTERVAL_MS = 1_100;
const LIMITED_PAUSE_MS = 5_000;
const TOO_MANY_REQUESTS = 429;

function getSuggestionRequest(facts: CustomCardFacts): SuggestCustomScriptRequest {
  const request: SuggestCustomScriptRequest = {};
  for (const { textKey } of Object.values(CustomTextSection)) {
    const text = facts[textKey]?.trim();
    if (text) {
      request[textKey] = text;
    }
  }
  const linkRequirementText = facts.linkRequirementText?.trim();
  if (linkRequirementText) {
    request.linkRequirementText = linkRequirementText;
  }
  return request;
}

export function useScriptSuggestion({ setId, facts, isEnabled, onSuggestion }: Params): UsedScriptSuggestion {
  const [answer, setAnswer] = useState<Answer>();
  const [failure, setFailure] = useState<Failure>();
  const [attempt, setAttempt] = useState(0);
  const nextRequestAt = useRef(0);
  const latest = useRef({ facts, onSuggestion });
  const textKey = getPrintedTextKey(facts);
  const isAnswered = answer?.textKey === textKey;
  const failureStatus = failure?.textKey === textKey ? failure.status : undefined;

  useEffect(() => {
    latest.current = { facts, onSuggestion };
  }, [facts, onSuggestion]);

  useEffect(() => {
    if (!isEnabled || isAnswered) {
      return undefined;
    }
    let isCurrent = true;
    let timeoutId: number;

    async function request() {
      nextRequestAt.current = Date.now() + REQUEST_INTERVAL_MS;
      try {
        const suggestion = await customCardsApi.suggestScript({
          setId,
          request: getSuggestionRequest(latest.current.facts),
        });
        if (isCurrent) {
          setFailure(undefined);
          setAnswer({ textKey, suggestion });
          latest.current.onSuggestion(suggestion);
        }
      } catch (error) {
        if (!isCurrent) {
          return;
        }
        const isLimited = error instanceof AccountApiError && error.status === TOO_MANY_REQUESTS;
        setFailure({ textKey, status: (isLimited ? SuggestionStatus.LIMITED : SuggestionStatus.FAILED).value });
        if (isLimited) {
          nextRequestAt.current = Date.now() + LIMITED_PAUSE_MS;
          timeoutId = window.setTimeout(() => void request(), LIMITED_PAUSE_MS);
        }
      }
    }

    const isFirstRequest = nextRequestAt.current === 0;
    const pause = isFirstRequest ? 0 : Math.max(TYPING_PAUSE_MS, nextRequestAt.current - Date.now());
    timeoutId = window.setTimeout(() => void request(), pause);
    return () => {
      isCurrent = false;
      window.clearTimeout(timeoutId);
    };
  }, [setId, textKey, isEnabled, isAnswered, attempt]);

  function getStatus(): SuggestionStatus {
    if (isAnswered) {
      return SuggestionStatus.READY.value;
    }
    return isEnabled ? (failureStatus ?? SuggestionStatus.LOADING.value) : SuggestionStatus.IDLE.value;
  }

  return {
    suggestion: answer?.suggestion,
    status: getStatus(),
    retry: () => {
      setFailure(undefined);
      setAttempt((current) => current + 1);
    },
  };
}
