import type { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";

type ColorStop = readonly [offset: number, color: string];

export type FaceBox = { x: number; y: number; width: number; height: number };

export type FaceFill =
  | string
  | { line: readonly [x1: number, y1: number, x2: number, y2: number]; stops: readonly ColorStop[] }
  | { center: readonly [x: number, y: number]; radius: number; stops: readonly ColorStop[] };

export type FaceFont = { family: string; size: number; weight: number; isItalic?: boolean };

export type FaceRectCommand = FaceBox & {
  kind: typeof CustomCardFaceCommandKind.RECT.value;
  fill: FaceFill;
};

export type FacePathCommand = {
  kind: typeof CustomCardFaceCommandKind.PATH.value;
  path: string;
  fill?: FaceFill;
  stroke?: FaceFill;
  strokeWidth?: number;
};

export type FaceTextCommand = {
  kind: typeof CustomCardFaceCommandKind.TEXT.value;
  text: string;
  x: number;
  y: number;
  font: FaceFont;
  fill: string;
  align: "left" | "center" | "right";
  stroke?: string;
  strokeWidth?: number;
  isSideways?: boolean;
};

export type FaceImageCommand = FaceBox & { kind: typeof CustomCardFaceCommandKind.IMAGE.value; isInherited?: boolean };

export type FaceLayerCommand = FaceBox & {
  kind: typeof CustomCardFaceCommandKind.LAYER.value;
  layer: string;
  source: FaceBox;
  clipPath?: string;
};

export type CustomCardFaceCommand =
  | FaceRectCommand
  | FacePathCommand
  | FaceTextCommand
  | FaceImageCommand
  | FaceLayerCommand;
