import { useSyncExternalStore } from "react";
import { isReplayPosition } from "@aegis/shared/replays/practice/isReplayPosition";
import type { ReplayPosition } from "@aegis/shared/replays/practice/ReplayPosition";
import type { SavedReplayPosition } from "@/replays/practice/SavedReplayPosition";

const STORAGE_KEY = "aegis.replay-practice.saved";
const limit = 30;
const none: SavedReplayPosition[] = [];

const listeners = new Set<() => void>();

function isSaved(value: unknown): value is SavedReplayPosition {
  if (typeof value !== "object" || value === null) return false;
  const { id, savedAt, position } = value as Record<string, unknown>;
  return typeof id === "string" && typeof savedAt === "number" && isReplayPosition(position);
}

function read(): SavedReplayPosition[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter(isSaved).slice(0, limit) : none;
  } catch {
    return none;
  }
}

let current = read();

function list(): SavedReplayPosition[] {
  return current;
}

function store(next: SavedReplayPosition[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  current = next;
  for (const listener of listeners) listener();
  return true;
}

function save(position: ReplayPosition): boolean {
  if (current.length >= limit) return false;
  return store([{ id: crypto.randomUUID(), savedAt: Date.now(), position }, ...current]);
}

function remove(id: string): void {
  store(current.filter((saved) => saved.id !== id));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function useList(): SavedReplayPosition[] {
  return useSyncExternalStore(subscribe, list, () => none);
}

export const savedReplayPositions = { limit, list, save, remove, useList };
