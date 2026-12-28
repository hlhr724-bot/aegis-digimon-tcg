import { setImmediate as yieldToEventLoop } from "node:timers/promises";
import { allCards } from "@aegis/shared/cards/registry";
import type { CardDefinition } from "@aegis/shared/cards/types";
import { compiledEffects, digivolutionRequirementsFor } from "@aegis/shared/effects/data";
import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { alignOfficialCard } from "#api/customCards/suggestion/alignOfficialCard";
import { cardsWithOwnEngineRules } from "#api/customCards/suggestion/cardsWithOwnEngineRules";
import { collectKeywordReminders } from "#api/customCards/suggestion/collectKeywordReminders";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { hasPieceEvidence } from "#api/customCards/suggestion/hasPieceEvidence";
import { learnClauseTemplate } from "#api/customCards/suggestion/learnClauseTemplate";
import type { ClauseObservation, LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { listClauseWords } from "#api/customCards/suggestion/listClauseWords";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";
import type { IndexedWording, SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

const sliceDurationMs = 8;

export async function buildSuggestionIndex(): Promise<SuggestionIndex> {
  const cards = allCards().filter(({ cardId, isToken }) => !isToken && !cardsWithOwnEngineRules.has(cardId));
  const runInSlices = createSlicedRunner();
  const reminders = new Set<string>();
  const officialNames = new Map<string, string>();
  await runInSlices(cards, (card) => {
    for (const reminder of collectKeywordReminders(listTexts(card))) {
      reminders.add(reminder);
    }
    for (const name of [card.nameEn, ...(card.forms ?? []), ...(card.attributes ?? []), ...(card.types ?? [])]) {
      officialNames.set(name.toLowerCase(), name);
    }
  });

  const observations = new Map<string, ClauseObservation[]>();
  const wordings: IndexedWording[] = [];
  const wordingByText = new Map<string, IndexedWording>();
  const wordingsByWord = new Map<string, number[]>();
  await runInSlices(cards, (card) => {
    const { cardId } = card;
    for (const text of listTexts(card)
      .flatMap(splitCardText)
      .map((clause) => clause.text)) {
      const normalizedText = normalizeClauseText(text).toLowerCase();
      const known = wordingByText.get(normalizedText);
      if (known !== undefined) {
        known.cardIds.push(cardId);
        continue;
      }
      const words = listClauseWords(text);
      const wording = { text, cardIds: [cardId], wordCount: words.size };
      wordingByText.set(normalizedText, wording);
      for (const word of words) {
        addToGroup({ groups: wordingsByWord, key: word, item: wordings.length });
      }
      wordings.push(wording);
    }
    const alignedClauses = alignOfficialCard({
      definition: card,
      effects: compiledEffects[cardId]?.effects ?? [],
      digivolutionRequirement: digivolutionRequirementsFor(cardId),
    });
    for (const { section, text, piece } of alignedClauses) {
      if (hasPieceEvidence({ text, piece, reminders })) {
        const { template, values } = readClauseTemplate({ text, reminders });
        addToGroup({
          groups: observations,
          key: getTemplateKey({ section, template }),
          item: { cardId, values, piece },
        });
      }
    }
  });

  const templates = new Map<string, LearnedTemplate>();
  await runInSlices([...observations], ([key, group]) => {
    templates.set(key, learnClauseTemplate(group));
  });
  return { reminders, officialNames, templates, wordings, wordingsByWord };
}

function listTexts({ effectText, inheritedEffectText, securityEffectText }: CardDefinition): string[] {
  return [effectText, inheritedEffectText, securityEffectText].filter((text) => text !== undefined);
}

function createSlicedRunner() {
  let sliceStart = performance.now();
  return async function runInSlices<Item>(items: readonly Item[], run: (item: Item) => void): Promise<void> {
    for (const item of items) {
      run(item);
      if (performance.now() - sliceStart > sliceDurationMs) {
        await yieldToEventLoop();
        sliceStart = performance.now();
      }
    }
  };
}
