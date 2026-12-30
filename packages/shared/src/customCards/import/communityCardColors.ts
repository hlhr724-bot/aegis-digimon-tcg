import { CardColor } from "#shared/schema/enums";

export const communityCardColors: readonly (readonly [string, CardColor])[] = [
  ["🔴", CardColor.Red],
  ["🔵", CardColor.Blue],
  ["🟡", CardColor.Yellow],
  ["🟢", CardColor.Green],
  ["⚫", CardColor.Black],
  ["🟣", CardColor.Purple],
  ["⚪", CardColor.White],
];
