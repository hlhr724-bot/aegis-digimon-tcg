import { useSyncExternalStore } from "react";

const STORAGE_KEY = "aegis.grand-entrance.pixels";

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
  try {
    localStorage.setItem(STORAGE_KEY, String(next));
  } catch {}
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function useEnabled(): boolean {
  return useSyncExternalStore(subscribe, isEnabled, () => true);
}

export const grandEntrancePixelsPreference = { isEnabled, setEnabled, useEnabled };
