import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type {
  CustomScriptSuggestion,
  SuggestCustomScriptRequest,
} from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import type { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import type { CustomScriptTextValidation } from "@aegis/shared/customCards/script/CustomScriptValidation";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import type { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";

export type PrintedChange = {
  textKey: (typeof CustomTextSection)[keyof typeof CustomTextSection]["textKey"];
  before: string;
  after: string;
};

export type CopiedFacts = SuggestCustomScriptRequest &
  Pick<CustomCardFacts, "optionName" | "optionColors" | "linkDp" | "linkRequirementText">;

export type CopiedFactsChange = { before: CopiedFacts; after: CopiedFacts };

export type PrintedText = SuggestCustomScriptRequest & Pick<CustomCardFacts, "kind" | "optionName">;

export type ScriptReading = { textKey: string; suggestion: CustomScriptSuggestion };

type ScriptRevision = {
  pausedEdits?: readonly string[];
  beforeTextEdit?: PrintedText;
  text: string;
  origin: ScriptOrigin;
  reading?: ScriptReading;
  printedChanges?: readonly PrintedChange[];
  copiedFacts?: CopiedFactsChange;
};

export type ScriptDraft = {
  rules?: CustomScriptRules;
  text: string;
  origin: ScriptOrigin;
  validation?: CustomScriptTextValidation;
  lastValidScript?: CompiledCard;
  confirmedKey?: string;
  isKeptManual: boolean;
  isSyncPaused?: boolean;
  pausedEdits?: readonly string[];
  beforeTextEdit?: PrintedText;
  history: readonly ScriptRevision[];
  reading?: ScriptReading;
};
