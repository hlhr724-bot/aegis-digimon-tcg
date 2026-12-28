const listeners = new Set<() => void>();

let openViews = 0;

function changeOpenViews(change: 1 | -1) {
  openViews += change;
  for (const listener of listeners) {
    listener();
  }
}

export const boardView = {
  isOpen() {
    return openViews > 0;
  },
  open() {
    changeOpenViews(1);
    return () => changeOpenViews(-1);
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
