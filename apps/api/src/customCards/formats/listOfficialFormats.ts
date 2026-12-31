import type { CardDefinition } from "@aegis/shared/cards/types";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import type { OfficialFormat } from "#api/customCards/formats/OfficialFormat";
import { getSuggestionCatalog } from "#api/customCards/suggestion/getSuggestionCatalog";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

const { EFFECT, INHERITED, SECURITY, OPTION, LINK } = CustomTextSection;

export function listOfficialFormats({ reminders }: Pick<SuggestionIndex, "reminders">): OfficialFormat[] {
  const formats = new Map<string, OfficialFormat>();
  for (const card of getSuggestionCatalog().cards) {
    for (const { section, text } of listSectionTexts(card)) {
      for (const clause of splitCardText(text)) {
        const { template, values } = readClauseTemplate({ text: clause.text, reminders });
        const key = getTemplateKey({ section, template });
        const known = formats.get(key);
        if (known === undefined) {
          formats.set(key, { key, section, template, values, text: clause.text, cardIds: [card.cardId] });
        } else if (!known.cardIds.includes(card.cardId)) {
          known.cardIds.push(card.cardId);
        }
      }
    }
  }
  return [...formats.values()];
}

function listSectionTexts(card: CardDefinition): Pick<OfficialFormat, "section" | "text">[] {
  return [
    { section: EFFECT.value, text: card.effectText ?? "" },
    { section: INHERITED.value, text: card.inheritedEffectText ?? "" },
    { section: SECURITY.value, text: card.securityEffectText ?? "" },
    { section: OPTION.value, text: card.optionEffect ?? "" },
    { section: LINK.value, text: card.linkEffect ?? "" },
  ];
}
