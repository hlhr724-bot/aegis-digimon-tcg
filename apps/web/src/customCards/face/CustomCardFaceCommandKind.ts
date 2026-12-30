export const CustomCardFaceCommandKind = {
  RECT: { name: "RECT", value: "rect" },
  PATH: { name: "PATH", value: "path" },
  TEXT: { name: "TEXT", value: "text" },
  LAYER: { name: "LAYER", value: "layer" },
  IMAGE: { name: "IMAGE", value: "image" },
} as const;

export type CustomCardFaceCommandKind =
  (typeof CustomCardFaceCommandKind)[keyof typeof CustomCardFaceCommandKind]["value"];
