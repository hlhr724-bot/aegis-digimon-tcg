import { CustomCardFramedLine } from "@/customCards/face/CustomCardFramedLine";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import type { CustomCardTextRun } from "@/customCards/face/splitCustomCardText";

const FRAMED_LABELS: readonly [label: RegExp, kind: CustomCardFramedLine][] = [
  [/^DNA Digivolve$/, CustomCardFramedLine.DNA_DIGIVOLVE.value],
  [/^(?:Digivolve|Burst Digivolve|App Fusion)$/, CustomCardFramedLine.DIGIVOLVE.value],
  [/^(?:Assembly|DigiXros) -\d+$/, CustomCardFramedLine.MATERIALS.value],
  [/^Rule$/, CustomCardFramedLine.RULE.value],
];

export function getCustomCardFramedLine(runs: readonly CustomCardTextRun[]): CustomCardFramedLine | undefined {
  const [first] = runs;
  if (first?.tone !== CustomCardTextTone.TIMING.value) {
    return undefined;
  }
  return FRAMED_LABELS.find(([label]) => label.test(first.text))?.[1];
}
