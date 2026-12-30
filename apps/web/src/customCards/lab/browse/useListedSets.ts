import { useCallback, useEffect, useRef, useState } from "react";
import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import type { CustomSetSort } from "@aegis/shared/customCards/CustomSetSort";
import { customCardsApi } from "@/customCards/api/customCardsApi";

type Params = { search: string; sort: CustomSetSort };

type ListedSets = {
  sets: CustomSetSummary[];
  page: number;
  hasMore: boolean;
  isLoading: boolean;
  error?: unknown;
};

const FIRST_PAGE = 1;

function appendNewSets(known: CustomSetSummary[], added: CustomSetSummary[]): CustomSetSummary[] {
  const knownIds = new Set(known.map(({ setId }) => setId));
  return [...known, ...added.filter(({ setId }) => !knownIds.has(setId))];
}

export function useListedSets({ search, sort }: Params) {
  const [state, setState] = useState<ListedSets>({ sets: [], page: 0, hasMore: false, isLoading: true });
  const latestRequest = useRef(0);
  const loadPage = useCallback(
    async (page: number) => {
      latestRequest.current += 1;
      const request = latestRequest.current;
      setState((current) => ({ ...current, error: undefined, isLoading: true }));
      try {
        const { sets, hasMore } = await customCardsApi.listListedSets({ search, sort, page });
        if (request === latestRequest.current) {
          setState((current) => ({
            sets: page === FIRST_PAGE ? sets : appendNewSets(current.sets, sets),
            page,
            hasMore,
            isLoading: false,
          }));
        }
      } catch (error) {
        if (request === latestRequest.current) {
          setState((current) =>
            page === FIRST_PAGE
              ? { sets: [], page: 0, hasMore: false, isLoading: false, error }
              : { ...current, isLoading: false, error },
          );
        }
      }
    },
    [search, sort],
  );
  useEffect(() => {
    void loadPage(FIRST_PAGE);
    return () => {
      latestRequest.current += 1;
    };
  }, [loadPage]);
  return { ...state, loadNextPage: () => loadPage(state.page + 1) };
}
