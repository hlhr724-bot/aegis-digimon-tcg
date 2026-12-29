import { useEffect, useRef, useState } from "react";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type {
  CustomScriptSuggestion,
  SuggestCustomScriptRequest,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { AccountApiError } from "@/account/client";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import type { ScriptReading } from "@/customCards/editor/draft/ScriptDraft";
import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";
import { SuggestionStatus } from "@/customCards/editor/effects/SuggestionStatus";

type SuggestionResult = { suggestion: CustomScriptSuggestion; previous?: CustomScriptSuggestion };

type Params = {
  setId: string;
  facts: CustomCardFacts;
  isEnabled: boolean;
  reading?: ScriptReading;
  beforeTextEdit?: SuggestCustomScriptRequest;
  onSuggestion: (result: SuggestionResult) => void;
};

export type UsedScriptSuggestion = {
  suggestion?: CustomScriptSuggestion;
  status: SuggestionStatus;
  retry: () => void;
};

type Failure = { textKey: string; status: SuggestionStatus };

const TYPING_PAUSE_MS = 600;
const REQUEST_INTERVAL_MS = 1_100;
const LIMITED_PAUSE_MS = 5_000;
const TOO_MANY_REQUESTS = 429;

function getSuggestionRequest(facts: SuggestCustomScriptRequest): SuggestCustomScriptRequest {
  const request: SuggestCustomScriptRequest = {};
  for (const { textKey } of Object.values(CustomTextSection)) {
    const text = facts[textKey]?.trim();
    if (text) {
      request[textKey] = text;
    }
  }
  return request;
}

export function useScriptSuggestion({
  setId,
  facts,
  isEnabled,
  reading,
  beforeTextEdit,
  onSuggestion,
}: Params): UsedScriptSuggestion {
  const [response, setAnswer] = useState<ScriptReading>();
  const [failure, setFailure] = useState<Failure>();
  const [attempt, setAttempt] = useState(0);
  const nextRequestAt = useRef(0);
  const applied = useRef<ScriptReading | undefined>(undefined);
  const latest = useRef({ facts, onSuggestion });
  const textKey = getPrintedTextKey(facts);
  const answer = reading?.textKey === textKey ? reading : response;
  const isAnswered = !beforeTextEdit && answer?.textKey === textKey;
  const failureStatus = failure?.textKey === textKey ? failure.status : undefined;

  useEffect(() => {
    latest.current = { facts, onSuggestion };
  }, [facts, onSuggestion]);

  useEffect(() => {
    if (!isEnabled) {
      applied.current = undefined;
      return undefined;
    }
    if (isAnswered) {
      if (response && answer === response && applied.current !== response) {
        latest.current.onSuggestion({ suggestion: response.suggestion });
      }
      applied.current = answer;
      return undefined;
    }
    applied.current = undefined;
    let isCurrent = true;
    let timeoutId: number;

    async function request() {
      nextRequestAt.current = Date.now() + REQUEST_INTERVAL_MS;
      try {
        let previous: CustomScriptSuggestion | undefined;
        if (beforeTextEdit) {
          const oldKey = getPrintedTextKey(beforeTextEdit);
          const cached = [reading, response].find((entry) => entry?.textKey === oldKey);
          previous =
            cached?.suggestion ??
            (await customCardsApi.suggestScript({ setId, request: getSuggestionRequest(beforeTextEdit) }));
        }
        if (!isCurrent) {
          return;
        }
        const suggestion = await customCardsApi.suggestScript({
          setId,
          request: getSuggestionRequest(latest.current.facts),
        });
        if (isCurrent) {
          setFailure(undefined);
          const result = { textKey, suggestion };
          applied.current = result;
          setAnswer(result);
          latest.current.onSuggestion({ suggestion, previous });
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
  }, [setId, textKey, isEnabled, isAnswered, answer, attempt, beforeTextEdit, reading, response]);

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
