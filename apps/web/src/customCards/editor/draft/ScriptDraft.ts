import type { CustomScriptTextValidation } from "@aegis/shared/customCards/script/CustomScriptValidation";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";

export type ScriptDraft = {
  text: string;
  origin: ScriptOrigin;
  validation?: CustomScriptTextValidation;
  lastValidScript?: CompiledCard;
  confirmedKey?: string;
  isKeptManual: boolean;
  previousTexts: readonly string[];
};
