import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";

const FRAME = 16;

export const customCardFaceMetrics = {
  width: customCardLimits.faceWidth,
  height: customCardLimits.faceHeight,
  frame: FRAME,
  innerWidth: customCardLimits.faceWidth - 2 * FRAME,
  innerRight: customCardLimits.faceWidth - FRAME,
  innerBottom: customCardLimits.faceHeight - FRAME,
  costPlateHeight: 130,
  nameBandHeight: 88,
  panelPaddingX: 26,
  effectChamfer: 24,
  effectPadding: { top: 24, bottom: 16 },
  footPadding: { top: 14, bottom: 12 },
  footLabelHeight: 30,
} as const;
