export const CustomMusicSlot = {
  MATCH: {
    name: "MATCH",
    value: "match",
    labelKey: "settings.customMusic",
    descriptionKey: "settings.customMusicDesc",
    clearKey: "settings.customMusicClear",
  },
  CLIMAX: {
    name: "CLIMAX",
    value: "climax",
    labelKey: "settings.climaxMusic",
    descriptionKey: "settings.climaxMusicDesc",
    clearKey: "settings.climaxMusicClear",
  },
} as const;

export type CustomMusicSlot = (typeof CustomMusicSlot)[keyof typeof CustomMusicSlot]["value"];
