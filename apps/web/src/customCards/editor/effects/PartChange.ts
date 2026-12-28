import type { CustomScriptPath } from "@aegis/shared/customCards/script/CustomScriptProblem";
import type { TranslationKey } from "@/i18n/translationTypes";

export type PartChange = {
  value: string;
  labelKey: TranslationKey;
  path: CustomScriptPath;
  changes: Readonly<Record<string, unknown>>;
  readKey?: string;
};
