export const MemoryMarkerColor = {
  BLUE: { name: "BLUE", value: "#2563eb", labelKey: "game.color.Blue" },
  GREEN: { name: "GREEN", value: "#21d69d", labelKey: "game.color.Green" },
  YELLOW: { name: "YELLOW", value: "#ffc342", labelKey: "game.color.Yellow" },
  RED: { name: "RED", value: "#e42250", labelKey: "game.color.Red" },
  PURPLE: { name: "PURPLE", value: "#8046d9", labelKey: "game.color.Purple" },
  WHITE: { name: "WHITE", value: "#f7faff", labelKey: "game.color.White" },
  BLACK: { name: "BLACK", value: "#192135", labelKey: "game.color.Black" },
} as const;

export type MemoryMarkerColor = (typeof MemoryMarkerColor)[keyof typeof MemoryMarkerColor]["value"];
