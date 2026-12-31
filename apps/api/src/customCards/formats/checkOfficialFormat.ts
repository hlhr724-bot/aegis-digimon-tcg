import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { FormatSupport } from "#api/customCards/formats/FormatCheck";
import type { FormatCheck, FormatVariation } from "#api/customCards/formats/FormatCheck";
import { isFaithfulVariation } from "#api/customCards/formats/isFaithfulVariation";
import type { OfficialFormat } from "#api/customCards/formats/OfficialFormat";
import { printFormatVariation } from "#api/customCards/formats/printFormatVariation";
import { shiftScriptColors } from "#api/customCards/formats/shiftScriptColors";
import { shiftTextColors } from "#api/customCards/formats/shiftTextColors";
import { variationNames } from "#api/customCards/formats/variationNames";
import { varyFormatValues } from "#api/customCards/formats/varyFormatValues";
import type { ClauseValue } from "#api/customCards/suggestion/ClauseTemplate";
import { findReviewedClause } from "#api/customCards/suggestion/findReviewedClause";
import { getSlotRole } from "#api/customCards/suggestion/getSlotRole";
import { isPrintedLeaf } from "#api/customCards/suggestion/isPrintedLeaf";
import { listColorCountSlots } from "#api/customCards/suggestion/listColorCountSlots";
import { listScriptLeaves } from "#api/customCards/suggestion/listScriptLeaves";
import { listSlotContexts } from "#api/customCards/suggestion/listSlotContexts";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";
import { reviewedDerivedRules } from "#api/customCards/suggestion/reviewedDerivedRules";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";

type Params = { index: SuggestionIndex; format: OfficialFormat };

const rules = { tokenNames: Object.values(variationNames).flat() };

export async function checkOfficialFormat({ index, format }: Params): Promise<FormatCheck> {
  const { section, values } = format;
  const textKey = Object.values(CustomTextSection).find(({ value }) => value === section)?.textKey ?? "effectText";
  const getScript = async (text: string): Promise<string | null> => {
    const { script, isComplete } = await suggestScript({ index, rules, request: { [textKey]: text } });
    return isComplete ? script : null;
  };
  const script = await getScript(format.text);
  if (script === null) {
    return { ...format, script, support: FormatSupport.NONE.value, variations: [] };
  }
  const contexts = listSlotContexts(format.key);
  const roles = contexts.map(getSlotRole);
  const colorSlots = listColorCountSlots({ piece: JSON.parse(script) as ScriptPiece, contexts });
  const derived = format.cardIds
    .map((cardId) => findReviewedClause({ reviewed: reviewedDerivedRules[cardId], text: format.text }))
    .find((found) => found !== undefined);
  const isComputed = (slot: number) =>
    colorSlots.some((colors) => colors.slot === slot) ||
    derived?.unwritten?.includes(slot) === true ||
    derived?.rules.some((rule) => "slot" in rule && rule.slot === slot) === true;
  const isWritten = createWrittenCheck(script);
  const optionCount = countOptions(script);
  const isFixed = (value: ClauseValue, slot: number) =>
    value === 0 ||
    roles[slot] === "host" ||
    (roles[slot] === "choice" && optionCount < Number(value) + 2) ||
    (!isWritten(value) && !isComputed(slot));
  const isKept = (value: ClauseValue, slot: number) => value === 1 || isFixed(value, slot);
  const hasColors = shiftTextColors({ text: format.text, variation: 1 }) !== format.text;
  if (!hasColors && values.every(isFixed)) {
    return { ...format, script, support: FormatSupport.FIXED.value, variations: [] };
  }
  const changes = [
    { support: FormatSupport.EVERY_VALUE.value, isTogether: false, isFixed },
    { support: FormatSupport.KEEPS_ONE.value, isTogether: false, isFixed: isKept },
    { support: FormatSupport.REPEATS_TOGETHER.value, isTogether: true, isFixed },
    { support: FormatSupport.REPEATS_TOGETHER.value, isTogether: true, isFixed: isKept },
  ];
  let closest: FormatCheck | undefined;
  for (const { support, ...change } of changes) {
    const variations: FormatVariation[] = [];
    for (const variation of [1, 2] as const) {
      const newValues = varyFormatValues({ values, variation, derived, ...change });
      const recolored = {
        values,
        text: shiftTextColors({ text: format.text, variation }),
        template: shiftTextColors({ text: format.template, variation }),
      };
      const text = printFormatVariation({ format: recolored, newValues, reminders: index.reminders });
      const varied = text === format.text ? null : await getScript(text);
      if (varied === null) {
        break;
      }
      const isFaithful = isFaithfulVariation({
        official: { script: shiftScriptColors({ script, variation }), text: recolored.text, values },
        varied: { script: varied, text, values: newValues },
        reminders: index.reminders,
        derived,
      });
      variations.push({ text, script: varied, isFaithful });
    }
    if (variations.length === 2) {
      const check = { ...format, script, support, variations };
      if (variations.every(({ isFaithful }) => isFaithful)) {
        return check;
      }
      closest ??= check;
    }
  }
  return closest ?? { ...format, script, support: FormatSupport.OWN_TEXT.value, variations: [] };
}

function countOptions(script: string): number {
  const options = listScriptLeaves({ value: JSON.parse(script) }).flatMap(
    ({ path }) => /\/options\/(\d+)\//.exec(path)?.[1] ?? [],
  );
  return new Set(options).size;
}

function createWrittenCheck(script: string): (value: ClauseValue) => boolean {
  const leaves = listScriptLeaves({ value: JSON.parse(script) }).map(({ value }) => value);
  return (value) =>
    leaves.some((leaf) =>
      typeof leaf === "number"
        ? Math.abs(leaf) === value
        : typeof leaf === "string" &&
          typeof value === "string" &&
          (isPrintedLeaf({ value: leaf, printed: value }) || leaf.toLowerCase().includes(`[${value.toLowerCase()}]`)),
    );
}
