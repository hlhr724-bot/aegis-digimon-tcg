import type { CustomBuildKeyword, CustomKeyword } from "@aegis/shared/customCards/CustomKeywordContracts";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { isCustomKeywordName } from "@aegis/shared/customCards/isCustomKeywordName";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import { collectCustomScriptTexts } from "#api/customCards/collectCustomScriptTexts";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { requireAllowedCustomText } from "#api/customCards/requireAllowedCustomText";

export function reviewCustomKeyword({ keywordId, name, reminder, script }: CustomKeyword): CustomBuildKeyword {
  if (!isCustomKeywordName(name)) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_KEYWORD.value);
  }
  requireAllowedCustomText([name, reminder]);
  if (script === null) {
    return { keywordId, name, reminder, effects: [] };
  }
  const validation = validateCustomScriptText(script, { isKeywordBody: true });
  if (!validation.isValid) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_KEYWORD.value);
  }
  requireAllowedCustomText(collectCustomScriptTexts(script));
  return { keywordId, name, reminder, effects: validation.script.effects };
}
