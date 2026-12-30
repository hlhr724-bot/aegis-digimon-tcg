import type { HalfScriptedCount } from "@/customCards/components/listHalfScriptedCounts";
import type { CheckState } from "@/customCards/editor/check/CheckState";
import type { EditorStep } from "@/customCards/editor/draft/EditorStep";
import type { TranslationKey } from "@/i18n/translationTypes";

export type CardCheck = {
  titleKey: TranslationKey;
  state: CheckState;
  bodyKeys: readonly TranslationKey[];
  counts?: readonly HalfScriptedCount[];
  step: EditorStep;
};
