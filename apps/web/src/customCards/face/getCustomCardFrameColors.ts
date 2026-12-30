import { CardColor } from "@aegis/shared/schema/enums";
import type { CustomCardFrameColor } from "@/customCards/face/CustomCardFrameColor";

const FRAME_COLORS: Record<CardColor, CustomCardFrameColor> = {
  [CardColor.Red]: "red",
  [CardColor.Blue]: "blue",
  [CardColor.Yellow]: "yellow",
  [CardColor.Green]: "green",
  [CardColor.Purple]: "purple",
  [CardColor.Black]: "black",
  [CardColor.White]: "white",
  [CardColor.None]: "white",
};

export function getCustomCardFrameColors(colors: readonly CardColor[]): CustomCardFrameColor[] {
  const frameColors = [...new Set(colors.map((color) => FRAME_COLORS[color]))];
  return frameColors.length > 0 ? frameColors : ["white"];
}
