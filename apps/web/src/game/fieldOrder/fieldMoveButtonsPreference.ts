import { useSyncExternalStore } from "react";

const STORAGE_KEY = "aegis.field-order.move-buttons";

const listeners = new Set<() => void>();

function readShown(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

let current = readShown();

function isShown(): boolean {
  return current;
}

function persist(next: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(next));
  } catch {
    return;
  }
}

function setShown(next: boolean): void {
  current = next;
  persist(next);
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function useShown(): boolean {
  return useSyncExternalStore(subscribe, isShown, () => false);
}

export const fieldMoveButtonsPreference = { isShown, setShown, useShown };
