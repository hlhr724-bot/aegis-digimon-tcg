import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import { getConfirmationKey } from "@/customCards/editor/draft/getConfirmationKey";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";

type Params = { card?: CustomSetCard; unconfirmedText: string | null };

const EMPTY_SCRIPT: ScriptDraft = {
  text: "",
  origin: ScriptOrigin.SUGGESTION.value,
  isKeptManual: false,
  previousTexts: [],
};

export function createScriptDraft({ card, unconfirmedText }: Params): ScriptDraft {
  const text = card?.script ?? unconfirmedText;
  if (!card || text === null) {
    return EMPTY_SCRIPT;
  }
  const isSaved = card.script !== null;
  const origin = (isSaved ? ScriptOrigin.SAVED : ScriptOrigin.AUTHOR).value;
  const script = changeScriptText({ script: EMPTY_SCRIPT, text, origin });
  return {
    ...script,
    previousTexts: [],
    ...(isSaved && { confirmedKey: getConfirmationKey({ facts: card.facts, scriptText: text }) }),
  };
}
