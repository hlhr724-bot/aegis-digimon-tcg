type LinePaint = { tagFill: readonly [top: string, bottom: string]; fill: string; stroke: string; text: string };

const DARK_CAPSULE = { fill: "rgba(18, 12, 14, 0.92)", stroke: "#e9e9ee", text: "#ffffff" } as const;
const WHITE_STRIP = { fill: "#ffffff", stroke: "#ffffff", text: "#1a1512" } as const;

export const CustomCardFramedLine = {
  DIGIVOLVE: { name: "DIGIVOLVE", value: "digivolve", tagFill: ["#0f2c50", "#2f6799"], ...DARK_CAPSULE },
  DNA_DIGIVOLVE: { name: "DNA_DIGIVOLVE", value: "dnaDigivolve", tagFill: ["#0f2c50", "#2f6799"], ...DARK_CAPSULE },
  MATERIALS: { name: "MATERIALS", value: "materials", tagFill: ["#0a5a41", "#17936a"], ...DARK_CAPSULE },
  RULE: { name: "RULE", value: "rule", tagFill: ["#1a1512", "#1a1512"], ...WHITE_STRIP },
} as const satisfies Record<string, LinePaint & { name: string; value: string }>;

export type CustomCardFramedLine = (typeof CustomCardFramedLine)[keyof typeof CustomCardFramedLine]["value"];
