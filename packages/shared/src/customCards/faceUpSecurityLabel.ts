import { PRINTED_TIMING_LABELS, printedTimingLabelPattern } from "#shared/effects/printedClauses";

const otherLabels = new Set(["Main", "Security", "Counter", "Hand", "Trash", "Breeding", "Rule"]);
const timings = Object.values(PRINTED_TIMING_LABELS)
  .filter((label) => !otherLabels.has(label))
  .map(printedTimingLabelPattern)
  .join("|");

export const faceUpSecurityLabel = `\\[Security\\](?=\\s*\\[(?:${timings})\\])`;
