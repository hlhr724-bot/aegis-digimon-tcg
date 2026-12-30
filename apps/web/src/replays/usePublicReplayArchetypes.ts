import { useEffect, useState } from "react";
import type { DeckFormat } from "@aegis/shared/deckFormat";
import { fetchPublicReplayArchetypes } from "@/replays/fetchPublicReplayArchetypes";

type UsePublicReplayArchetypesParams = {
  format: DeckFormat | undefined;
  load?: (format: DeckFormat | undefined) => Promise<string[]>;
};

export function usePublicReplayArchetypes({
  format,
  load = fetchPublicReplayArchetypes,
}: UsePublicReplayArchetypesParams): string[] {
  const [archetypes, setArchetypes] = useState<string[]>([]);
  useEffect(() => {
    let current = true;
    void load(format)
      .catch(() => [])
      .then((names) => {
        if (current) {
          setArchetypes(names);
        }
      });
    return () => {
      current = false;
    };
  }, [format, load]);
  return archetypes;
}
