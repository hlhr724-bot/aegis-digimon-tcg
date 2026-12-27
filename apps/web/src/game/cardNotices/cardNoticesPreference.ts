import { useSyncExternalStore } from "react";

const STORAGE_KEY = "aegis.card-notices.enabled";

const listeners = new Set<() => void>();

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

let current = readEnabled();

function isEnabled(): boolean {
  return current;
}

function setEnabled(next: boolean): void {
  current = next;
  for (const listener of listeners) listener();
  try {
    localStorage.setItem(STORAGE_KEY, String(next));
  } catch {
    return;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function useEnabled(): boolean {
  return useSyncExternalStore(subscribe, isEnabled, () => true);
}

export const cardNoticesPreference = { isEnabled, setEnabled, useEnabled };
