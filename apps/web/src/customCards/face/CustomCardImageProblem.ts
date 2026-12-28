export const CustomCardImageProblem = {
  UNSUPPORTED_TYPE: { name: "UNSUPPORTED_TYPE", value: "unsupportedType" },
  UNREADABLE: { name: "UNREADABLE", value: "unreadable" },
  TOO_LARGE: { name: "TOO_LARGE", value: "tooLarge" },
  RENDER_FAILED: { name: "RENDER_FAILED", value: "renderFailed" },
} as const;

export type CustomCardImageProblem = (typeof CustomCardImageProblem)[keyof typeof CustomCardImageProblem]["value"];
