const listeners = new Set<() => void>();
let version = 0;

function publishChange(): void {
  version += 1;
  for (const listener of listeners) {
    listener();
  }
}

export const customBuildVersion = {
  publishChange,
  getVersion: (): number => version,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
