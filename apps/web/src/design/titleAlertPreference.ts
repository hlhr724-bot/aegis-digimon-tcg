const storageKey = "aegis.title-alert.enabled";

function read() {
  try {
    return localStorage.getItem(storageKey) !== "false";
  } catch {
    return true;
  }
}

function persist(next: boolean) {
  try {
    localStorage.setItem(storageKey, String(next));
  } catch {
    return;
  }
}

let enabled = read();

export const titleAlertPreference = {
  isEnabled() {
    return enabled;
  },
  setEnabled(next: boolean) {
    enabled = next;
    persist(next);
  },
};
