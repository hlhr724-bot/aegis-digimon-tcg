import type { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { getScriptToSave } from "@/customCards/editor/draft/getScriptToSave";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";
import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";

type Params = {
  facts: CustomCardFacts;
  artMode: CustomCardArtMode;
  artHash: string | null;
  artCrop: CustomCardArtCrop;
  script: ScriptDraft;
  cardNumber: number | undefined;
};

export function getDraftKey({ facts, artMode, artHash, artCrop, script, cardNumber }: Params): string {
  const authorScript = script.origin === ScriptOrigin.SUGGESTION.value ? "" : script.text;
  return JSON.stringify([
    facts,
    artMode,
    artHash,
    artCrop,
    authorScript,
    getScriptToSave({ facts, script }),
    cardNumber,
  ]);
}
