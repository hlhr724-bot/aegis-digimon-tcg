import { useCallback, useEffect, useState } from "react";
import type { DeckFormat } from "@aegis/shared/deckFormat";
import { fetchPublicReplayArchetypes } from "@/replays/fetchPublicReplayArchetypes";

type UsePublicReplayArchetypesParams = {
  format: DeckFormat | undefined;
  load?: (format: DeckFormat | undefined) => Promise<string[]>;
};

export type PublicReplayArchetypesState = {
  archetypes: string[];
  outdated: boolean;
  retry: () => void;
};

type LoadedArchetypes = { format: DeckFormat | undefined; archetypes: string[] };

export function usePublicReplayArchetypes({
  format,
  load = fetchPublicReplayArchetypes,
}: UsePublicReplayArchetypesParams): PublicReplayArchetypesState {
  const [loaded, setLoaded] = useState<LoadedArchetypes>({ format, archetypes: [] });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    void load(format)
      .then((archetypes) => {
        if (current) {
          setLoaded({ format, archetypes });
        }
      })
      .catch(() => {
        if (current) {
          setLoaded((previous) => (previous.format === format ? previous : { format, archetypes: [] }));
        }
      });
    return () => {
      current = false;
    };
  }, [format, load, attempt]);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { archetypes: loaded.archetypes, outdated: loaded.format !== format, retry };
}
