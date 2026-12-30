import { Fragment } from "react";
import { isFaceUpSecuritySentence } from "@aegis/shared/customCards/isFaceUpSecuritySentence";
import { getOptionalTriggerPassages } from "@/game/overlay/choice/getOptionalTriggerPassages";
import { getInspectorMarker } from "@/game/getInspectorMarker";
import { useCardTranslations } from "@/i18n/useCardTranslations";
import { useResolvedCardText } from "@/i18n/useResolvedCardText";
import type { CardTextField } from "@/i18n/CardTextField";
import { resolveTranslatedKeyword } from "@/i18n/resolveTranslatedKeyword";
import { getTranslatedKeywordReminder } from "@/i18n/getTranslatedKeywordReminder";
import "./EffectText.css";
import { inlineInspectorKeywordLines } from "./arenaInspectorModel";
import { KEYWORD_GLOSSARY, OFFICIAL_COMPREHENSIVE_RULES_URL } from "./keywordGlossary";
import { customKeywordRegistry } from "@/customCards/builds/customKeywordRegistry";
import { findCardMechanic } from "@/game/findCardMechanic";
import { keywordRuleHintLink, normalizeKeywordBrackets } from "./keywordReminders";
import { BadgeHint } from "./piece/BadgeHint";

/** A printed keyword, explained on tap when the Comprehensive Rules define it. */
type KeywordParams = { keyword: string; inspector: boolean; cardId?: string };

function KeywordMark({ keyword, inspector, cardId }: KeywordParams) {
  const translations = useCardTranslations();
  const resolved = resolveTranslatedKeyword({ keyword, translations });
  const name = keyword.replace(/^[＜<]|[＞>]$/g, "");
  const tokenKeyword = customKeywordRegistry.get(name);
  const label = tokenKeyword ? keyword.replace(name, () => tokenKeyword.name) : resolved.label;
  const customKeyword = tokenKeyword ?? (cardId ? customKeywordRegistry.findPrinted({ cardId, name }) : undefined);
  const officialEntry = Object.hasOwn(KEYWORD_GLOSSARY, resolved.base) ? KEYWORD_GLOSSARY[resolved.base] : undefined;
  const entry = customKeyword?.reminder ? customKeyword : officialEntry;
  if (!entry) return <mark data-kind="keyword">{label}</mark>;
  return (
    <BadgeHint
      className="card-effect-text__keyword"
      role={inspector ? "button" : undefined}
      tabIndex={inspector ? 0 : undefined}
      onKeyDown={(event) => {
        if (inspector && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}
      hint={{
        title: normalizeKeywordBrackets(label),
        description: getTranslatedKeywordReminder({
          keyword: resolved.reminderKeyword,
          fallback: entry.reminder,
          translations,
        }),
        link: keywordRuleHintLink(resolved.base),
      }}
    >
      <mark data-kind="keyword">{label}</mark>
    </BadgeHint>
  );
}

type MarkerParams = { marker: string; inspector: boolean; isFaceUpSecurity: boolean };

function TimingMark({ marker, inspector, isFaceUpSecurity }: MarkerParams) {
  const mark = (
    <mark
      data-kind="timing"
      data-face-up-security={isFaceUpSecurity || undefined}
      data-marker={inspector ? (getInspectorMarker({ text: marker }) ?? "reference") : undefined}
    >
      {marker}
    </mark>
  );
  const mechanic = findCardMechanic({ marker });
  if (!mechanic) {
    return mark;
  }
  return (
    <BadgeHint
      className="card-effect-text__mechanic"
      role={inspector ? "button" : undefined}
      tabIndex={inspector ? 0 : undefined}
      onKeyDown={(event) => {
        if (inspector && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}
      hint={{
        title: marker,
        description: mechanic.reminder,
        link: { label: `Comprehensive Rules ${mechanic.rule}`, href: OFFICIAL_COMPREHENSIVE_RULES_URL },
      }}
    >
      {mark}
    </BadgeHint>
  );
}

/**
 * Printed timing and keyword markers shared by card details and effect notices.
 * `asciiBrackets` prints the card data's full-width ＜Keyword＞ brackets as <Keyword>.
 */
type Params = {
  text: string;
  emphasizeOptional?: boolean;
  asciiBrackets?: boolean;
  inspector?: boolean;
  cardId?: string;
  field?: CardTextField;
  surface?: string;
  allowContext?: boolean;
  timing?: string;
};

export function EffectText({
  text,
  emphasizeOptional = false,
  asciiBrackets = false,
  inspector = false,
  cardId,
  field,
  surface,
  allowContext = false,
  timing,
}: Params) {
  const result = useResolvedCardText({ text, cardId, field, surface, allowContext, timing });
  const lines = inlineInspectorKeywordLines(result.text);

  function renderMarkers(value: string) {
    return value.split(/(\[[^\]]+\]|＜[^＞]+＞|<[^<>\r\n]+>|（每回合\d+次）)/g).map((part, index, parts) => {
      if (/^\[/.test(part) || (inspector && /^（每回合\d+次）$/.test(part))) {
        const isFaceUpSecurity = isFaceUpSecuritySentence(parts.slice(index, index + 3).join(""));
        return <TimingMark key={index} marker={part} inspector={inspector} isFaceUpSecurity={isFaceUpSecurity} />;
      }
      const label = asciiBrackets ? normalizeKeywordBrackets(part) : part;
      if (/^[＜<].+[＞>]$/.test(part)) {
        return <KeywordMark key={index} inspector={inspector} keyword={label} cardId={cardId} />;
      }
      return <span key={index}>{label}</span>;
    });
  }

  function renderPassages() {
    if (!emphasizeOptional) return renderMarkers(lines);
    const passages = getOptionalTriggerPassages({
      cardId,
      timing,
      source: inlineInspectorKeywordLines(text),
      text: lines,
    });
    return passages.map((passage, index) =>
      passage.emphasized ? (
        <strong key={index} className="decision-overlay__effect-step">
          {renderMarkers(passage.text)}
        </strong>
      ) : (
        <Fragment key={index}>{renderMarkers(passage.text)}</Fragment>
      ),
    );
  }

  return (
    <span
      key={`${asciiBrackets}:${lines}`}
      className="card-effect-text"
      data-inspector={inspector || undefined}
      data-translation-status={result.status}
      data-translation-source={result.source}
    >
      {renderPassages()}
    </span>
  );
}
