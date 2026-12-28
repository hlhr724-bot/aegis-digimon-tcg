const storageKey = "aegis.arena-3d.wrap-crowded-rows";

const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(storageKey) !== "false";
  } catch {
    return true;
  }
}

let wrapped = read();

function persist(next: boolean) {
  try {
    localStorage.setItem(storageKey, String(next));
  } catch {
    return;
  }
}

export const crowdedRowsPreference = {
  isWrapped() {
    return wrapped;
  },
  setWrapped(next: boolean) {
    if (wrapped === next) return;
    wrapped = next;
    persist(next);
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
