type MatchIdList = { matchId: string; ids: readonly string[] };

const noIds: readonly string[] = [];

function read(storageKey: string): MatchIdList | undefined {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (typeof stored !== "object" || stored === null || !("matchId" in stored) || !("ids" in stored)) {
      return undefined;
    }
    const { matchId, ids } = stored;
    if (typeof matchId !== "string" || !Array.isArray(ids)) {
      return undefined;
    }
    return { matchId, ids: ids.filter((id): id is string => typeof id === "string") };
  } catch {
    return undefined;
  }
}

function persist({ storageKey, list }: { storageKey: string; list: MatchIdList }) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(list));
  } catch {
    return;
  }
}

export function createMatchIdListStore({ storageKey }: { storageKey: string }) {
  const listeners = new Set<() => void>();
  let current = read(storageKey);

  return {
    getIds(matchId: string): readonly string[] {
      return current?.matchId === matchId ? current.ids : noIds;
    },
    setIds(list: MatchIdList) {
      current = list;
      persist({ storageKey, list });
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
