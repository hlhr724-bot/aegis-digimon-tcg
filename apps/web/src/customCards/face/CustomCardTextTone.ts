export const CustomCardTextTone = {
  PLAIN: { name: "PLAIN", value: "plain", isTag: false },
  REMINDER: { name: "REMINDER", value: "reminder", isTag: false },
  TIMING: { name: "TIMING", value: "timing", isTag: true },
  FACE_UP_SECURITY: { name: "FACE_UP_SECURITY", value: "faceUpSecurity", isTag: true },
  USE_LIMIT: { name: "USE_LIMIT", value: "useLimit", isTag: true },
  COLOR: { name: "COLOR", value: "color", isTag: false },
  KEYWORD: { name: "KEYWORD", value: "keyword", isTag: true },
} as const;

export type CustomCardTextTone = (typeof CustomCardTextTone)[keyof typeof CustomCardTextTone]["value"];
