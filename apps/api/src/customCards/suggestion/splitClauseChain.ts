import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import { suggestionLimits } from "#api/customCards/suggestion/suggestionLimits";

const connector = /(?:[.,]|(?<=>))then(?:,| )/;
const slot = /#|\[\*\]/g;
const boundToOnePart = /・|<save>|\bif you d(?:o|id)\b|\bthis effect\b/;
const leadingCondition = /^(?:when|whenever|if|while|for|during)\b/;

export function splitClauseChain({ template, values }: ClauseTemplate): ClauseTemplate[] | undefined {
  const parts = template.split(connector);
  const canChain =
    parts.length > 1 &&
    parts.length <= suggestionLimits.chainPartsMax &&
    !boundToOnePart.test(template) &&
    !parts.slice(0, -1).some((part) => leadingCondition.test(part));
  if (!canChain) {
    return undefined;
  }
  let start = 0;
  return parts.map((part) => {
    const end = start + (part.match(slot)?.length ?? 0);
    const partValues = values.slice(start, end);
    start = end;
    return { template: part, values: partValues };
  });
}
