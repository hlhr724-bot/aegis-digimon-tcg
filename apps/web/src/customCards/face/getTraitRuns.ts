import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";
import type { CustomCardTextRun } from "@/customCards/face/splitCustomCardText";

const TRAIT_SEPARATOR = "|";

export function getTraitRuns({ form, secondForm, attributes, types }: CustomCardFacts): CustomCardTextRun[] {
  return [[form, secondForm].filter(Boolean).join("/"), attributes.join(" / "), types.join(" / ")]
    .filter((group) => group !== "")
    .flatMap((group, index) => {
      const run = { text: group, tone: CustomCardTextTone.PLAIN.value };
      return index === 0 ? [run] : [{ text: ` ${TRAIT_SEPARATOR} `, tone: CustomCardTextTone.REMINDER.value }, run];
    });
}
