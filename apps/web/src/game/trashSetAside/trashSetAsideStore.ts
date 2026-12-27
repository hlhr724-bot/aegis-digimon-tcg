const storageKey = "aegis.match.trash-set-aside";

type SetAsideCards = { matchId: string; instanceIds: readonly string[] };

type ToggleParams = { matchId: string; instanceId: string };

const noCards: readonly string[] = [];
const listeners = new Set<() => void>();

function read(): SetAsideCards | undefined {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (typeof stored !== "object" || stored === null || !("matchId" in stored) || !("instanceIds" in stored)) {
      return undefined;
    }
    const { matchId, instanceIds } = stored;
    if (typeof matchId !== "string" || !Array.isArray(instanceIds)) {
      return undefined;
    }
    return { matchId, instanceIds: instanceIds.filter((id): id is string => typeof id === "string") };
  } catch {
    return undefined;
  }
}

let current = read();

function persist(next: SetAsideCards) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    return;
  }
}

function getInstanceIds(matchId: string): readonly string[] {
  return current?.matchId === matchId ? current.instanceIds : noCards;
}

export const trashSetAsideStore = {
  getInstanceIds,
  toggle({ matchId, instanceId }: ToggleParams) {
    const instanceIds = getInstanceIds(matchId);
    current = {
      matchId,
      instanceIds: instanceIds.includes(instanceId)
        ? instanceIds.filter((id) => id !== instanceId)
        : [...instanceIds, instanceId],
    };
    persist(current);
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
