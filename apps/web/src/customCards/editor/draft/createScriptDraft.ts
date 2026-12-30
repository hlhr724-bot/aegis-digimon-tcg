import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import { changeScriptText } from "@/customCards/editor/draft/changeScriptText";
import { getConfirmationKey } from "@/customCards/editor/draft/getConfirmationKey";
import type { ScriptDraft } from "@/customCards/editor/draft/ScriptDraft";
import type { LocalScriptDraft } from "@/customCards/editor/draft/scriptDraftStorage";
import { ScriptOrigin } from "@/customCards/editor/draft/ScriptOrigin";

type Params = { card?: CustomSetCard; draft?: LocalScriptDraft; rules?: CustomScriptRules };

const EMPTY_SCRIPT: ScriptDraft = {
  text: "",
  origin: ScriptOrigin.SUGGESTION.value,
  isKeptManual: false,
  history: [],
};

export function createScriptDraft({ card, draft, rules }: Params): ScriptDraft {
  const text = card?.script ?? draft?.text;
  if (!card || !text) {
    return { ...EMPTY_SCRIPT, rules };
  }
  const isSaved = card.script !== null;
  const origin = (isSaved ? ScriptOrigin.SAVED : ScriptOrigin.AUTHOR).value;
  const script = changeScriptText({ script: { ...EMPTY_SCRIPT, rules }, text, origin });
  return {
    ...script,
    beforeTextEdit: isSaved ? undefined : draft?.beforeTextEdit,
    history: [],
    ...(isSaved && { confirmedKey: getConfirmationKey({ facts: card.facts, scriptText: text }) }),
  };
}
