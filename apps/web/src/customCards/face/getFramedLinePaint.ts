import { CustomCardFramedLine } from "@/customCards/face/CustomCardFramedLine";

export function getFramedLinePaint(kind: CustomCardFramedLine) {
  return Object.values(CustomCardFramedLine).find(({ value }) => value === kind) ?? CustomCardFramedLine.DIGIVOLVE;
}
