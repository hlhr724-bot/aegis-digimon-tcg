import type { PrintedOnlyClause } from "@aegis/shared/customCards/PrintedOnlyClause";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { readPrintedTiming } from "@aegis/shared/customCards/readPrintedTiming";
import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import { createSectionEffect } from "@/customCards/editor/effects/createSectionEffect";
import { getPrintedTrigger } from "@/customCards/editor/effects/getPrintedTrigger";
import { SECTION_TRIGGERS } from "@/customCards/editor/effects/SECTION_TRIGGERS";

const RULE_LINE = /^\s*\[Rule\]/i;

type Params = { sentence?: Pick<PrintedOnlyClause, "section" | "text">; action: Action };

export function createExampleEffect({ sentence, action }: Params): CardEffect {
  const { section = CustomTextSection.EFFECT.value, text } = sentence ?? {};
  const timing = readPrintedTiming(text ?? "");
  const trigger = RULE_LINE.test(text ?? "")
    ? "Rule"
    : (SECTION_TRIGGERS[section] ?? timing?.triggers[0] ?? getPrintedTrigger(text ?? "") ?? "OnPlay");
  return {
    ...createSectionEffect({ section, trigger, sentence: text }),
    ...(timing?.frequency && { frequency: timing.frequency }),
    actions: [action],
  };
}
