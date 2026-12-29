import { useSyncExternalStore } from "react";
import { ArenaUiScale } from "@/design/arenaAppearance/ArenaUiScale";
import { EffectTransparency } from "@/design/arenaAppearance/EffectTransparency";
import { FieldCardAlignment } from "@/design/arenaAppearance/FieldCardAlignment";
import { getFieldCardAlignment } from "@/design/arenaAppearance/getFieldCardAlignment";
import { MemoryMarkerColor } from "@/design/arenaAppearance/MemoryMarkerColor";
import { parseMemoryMarkerColor } from "@/design/arenaAppearance/parseMemoryMarkerColor";
import { Side } from "@/game/side";

type Appearance = {
  scale: ArenaUiScale;
  transparency: EffectTransparency;
  alignment: FieldCardAlignment;
  memoryColors: Record<Side, string>;
};
const STORAGE_KEY = "aegis.arena-appearance";
const defaults: Appearance = {
  alignment: FieldCardAlignment.CENTER.value,
  memoryColors: { [Side.Viewer]: MemoryMarkerColor.BLUE.value, [Side.Opponent]: MemoryMarkerColor.YELLOW.value },
  scale: ArenaUiScale.DEFAULT.value,
  transparency: EffectTransparency.OPAQUE.value,
};
const listeners = new Set<() => void>();

function parseAppearance(value: unknown): Appearance {
  if (!value || typeof value !== "object") {
    return defaults;
  }
  const memoryColors: unknown = Reflect.get(value, "memoryColors");
  function readColor(side: Side) {
    const color: unknown = memoryColors && typeof memoryColors === "object" ? Reflect.get(memoryColors, side) : null;
    return parseMemoryMarkerColor(color) ?? defaults.memoryColors[side];
  }
  const scale = Object.values(ArenaUiScale).find((entry) => entry.value === Reflect.get(value, "scale"));
  const transparency = Object.values(EffectTransparency).find(
    (entry) => entry.value === Reflect.get(value, "transparency"),
  );
  return {
    alignment: getFieldCardAlignment(Reflect.get(value, "alignment")).value,
    memoryColors: { [Side.Viewer]: readColor(Side.Viewer), [Side.Opponent]: readColor(Side.Opponent) },
    scale: scale?.value ?? defaults.scale,
    transparency: transparency?.value ?? defaults.transparency,
  };
}

function readAppearance(): Appearance {
  try {
    return parseAppearance(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    return defaults;
  }
}

let current = readAppearance();

function applyAppearance() {
  if (typeof document === "undefined") {
    return;
  }
  const scale = Object.values(ArenaUiScale).find((entry) => entry.value === current.scale) ?? ArenaUiScale.DEFAULT;
  const transparency =
    Object.values(EffectTransparency).find((entry) => entry.value === current.transparency) ??
    EffectTransparency.OPAQUE;
  document.documentElement.style.setProperty("--arena-card-alignment", current.alignment);
  document.documentElement.dataset.arenaUiScale = scale.value;
  document.documentElement.dataset.effectTransparency = transparency.value;
  document.documentElement.style.setProperty("--arena-ui-scale", String(scale.factor));
  document.documentElement.style.setProperty("--arena-prompt-opacity", transparency.panel);
  document.documentElement.style.setProperty("--arena-prompt-scrim", String(transparency.scrim));
}

function getAppearance() {
  return current;
}

function setAppearance(next: Appearance) {
  current = parseAppearance(next);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    applyAppearance();
  }
  applyAppearance();
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function useAppearance() {
  return useSyncExternalStore(subscribe, getAppearance, () => defaults);
}

function resetAppearance() {
  setAppearance(defaults);
}

applyAppearance();

export const arenaAppearancePreference = { getAppearance, setAppearance, useAppearance, resetAppearance };
