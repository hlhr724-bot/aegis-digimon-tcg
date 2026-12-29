import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";

const distinctLevels =
  /^if dna digivolving,by returning # of each (digimon )?card with different levels from your opponent's trash to the (top|bottom) of the deck,gain # memory for each card returned$/;

type Params = { clause: ClauseTemplate; isOption?: boolean };
export function readDnaAction({ clause: { template, values }, isOption }: Params): Action | undefined {
  const [count, amount] = values;
  if (isOption && template === "# of your digimon may dna digivolve into this card" && count === 2) {
    return {
      kind: "DnaDigivolve",
      materials: [
        { zone: "battleArea", filter: { controller: "mine", kind: ["Digimon"] }, count: 1 },
        { zone: "battleArea", filter: { controller: "mine", kind: ["Digimon"] }, count: 1 },
      ],
      into: { isSelfRef: true },
      payCost: true,
      optional: true,
    };
  }
  const match = distinctLevels.exec(template);
  if (!match || count !== 1 || typeof amount !== "number" || amount < 1) {
    return undefined;
  }
  const trackCount = "returnedDistinctLevels";
  return {
    kind: "GainMemory",
    amount,
    condition: { kind: "isDnaDigivolving" },
    optional: true,
    abortOnDecline: true,
    cost: {
      kind: "return",
      target: {
        filter: { zone: "trash", controller: "opponent", ...(match[1] && { kind: ["Digimon"] }), hasLevel: true },
        count: "all",
        distinctLevels: true,
      },
      to: match[2] === "top" ? "deckTop" : "deckBottom",
      orderReturnedCards: true,
      trackCount,
    },
    scaling: { per: 1, unit: "namedCount", countSource: trackCount },
  };
}
