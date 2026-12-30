import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { getPlacedOptionFilter } from "#api/customCards/suggestion/getPlacedOptionFilter";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

const securityPlay =
  /^when (?:this card is )?trashed from (?:the|your) security stack,you may play this card without paying (?:the|its) (?:play )?cost$/;
const playDiscount =
  /^when this card would be played,reduce (?:the paid|its) play cost by # for each placed\[\*\]s? ?in your battle area$/;

export function readUntimedEffect({ template, values }: ClauseTemplate): ScriptPiece | undefined {
  if (securityPlay.test(template)) {
    return {
      effects: [
        {
          trigger: "OnDiscardSecurity",
          actions: [
            {
              kind: "PlayWithoutCost",
              target: { filter: { isSelfRef: true }, count: 1, isSelf: true },
              payCost: false,
              optional: true,
            },
          ],
        },
      ],
    };
  }
  const [amount, name] = values;
  if (playDiscount.test(template) && typeof amount === "number" && amount > 0 && typeof name === "string" && name) {
    return {
      effects: [
        {
          trigger: "Static",
          actions: [
            {
              kind: "Replacement",
              event: "wouldBePlayed",
              mode: "reduceCost",
              sourceFilter: { isSelfRef: true },
              amount,
              scaling: {
                unit: "cards",
                per: 1,
                filter: { ...getPlacedOptionFilter(name), controller: "mine", zone: "battleArea" },
              },
            },
          ],
        },
      ],
    };
  }
  return undefined;
}
