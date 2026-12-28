import type { CustomCardTemplateShape } from "@/customCards/face/CustomCardTemplateShape";

type ShapeMetrics = {
  windowBottom: number;
  effectBottom: number;
  effectTextBottom: number;
  bandTop: number;
  bandHeight: number;
  bandCenterY: number;
  traitsTop: number;
  footTop: number;
  footHeight: number;
};

const SMALL_FRAME = { windowBottom: 3022, effectBottom: 3070, effectTextBottom: 2935 };
const PLAIN_BAND = { bandTop: 3095, bandHeight: 305, bandCenterY: 3222, traitsTop: 3347 };
const LOW_BAND = { bandTop: 3685, bandHeight: 364, bandCenterY: 3836, traitsTop: 3958 };

export const customCardTemplateMetrics = {
  width: 2977,
  height: 4141,
  bandLeft: 164,
  bandWidth: 2640,
  textLeft: 250,
  textRight: 2735,
  evoTop: 672,
  shapes: {
    digimon: {
      windowBottom: 3166,
      effectBottom: 3190,
      effectTextBottom: 3045,
      bandTop: 3185,
      bandHeight: 364,
      bandCenterY: 3336,
      traitsTop: 3458,
      footTop: 3550,
      footHeight: 735,
    },
    "digimon-tall": {
      windowBottom: 3660,
      effectBottom: 3690,
      effectTextBottom: 3545,
      ...LOW_BAND,
      footTop: 0,
      footHeight: 0,
    },
    "digimon-link": {
      windowBottom: 3215,
      effectBottom: 3190,
      effectTextBottom: 3045,
      ...LOW_BAND,
      footTop: 3215,
      footHeight: 455,
    },
    ace: {
      windowBottom: 3190,
      effectBottom: 3190,
      effectTextBottom: 3045,
      bandTop: 3215,
      bandHeight: 364,
      bandCenterY: 3366,
      traitsTop: 3488,
      footTop: 3525,
      footHeight: 616,
    },
    dual: {
      windowBottom: 3166,
      effectBottom: 2910,
      effectTextBottom: 2765,
      bandTop: 2905,
      bandHeight: 364,
      bandCenterY: 3056,
      traitsTop: 3178,
      footTop: 3285,
      footHeight: 742,
    },
    egg: {
      ...SMALL_FRAME,
      bandTop: 3061,
      bandHeight: 376,
      bandCenterY: 3214,
      traitsTop: 3339,
      footTop: 3470,
      footHeight: 720,
    },
    tamer: { ...SMALL_FRAME, ...PLAIN_BAND, footTop: 3450, footHeight: 740 },
    option: { ...SMALL_FRAME, ...PLAIN_BAND, footTop: 3450, footHeight: 740 },
    "option-link": {
      ...SMALL_FRAME,
      bandTop: 3685,
      bandHeight: 305,
      bandCenterY: 3812,
      traitsTop: 3937,
      footTop: 3095,
      footHeight: 575,
    },
  } satisfies Record<CustomCardTemplateShape, ShapeMetrics>,
} as const;
