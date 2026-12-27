const storageKey = "aegis.notice.grouping";

const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(storageKey) === "true";
  } catch {
    return false;
  }
}

let enabled = read();

function persist(next: boolean) {
  try {
    localStorage.setItem(storageKey, String(next));
  } catch {
    return;
  }
}

export const noticeGroupingPreference = {
  isEnabled() {
    return enabled;
  },
  setEnabled(next: boolean) {
    if (enabled === next) {
      return;
    }
    enabled = next;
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
