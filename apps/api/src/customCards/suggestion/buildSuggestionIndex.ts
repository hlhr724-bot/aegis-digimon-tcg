import { setImmediate as yieldToEventLoop } from "node:timers/promises";
import { allCards } from "@aegis/shared/cards/registry";
import type { CardDefinition } from "@aegis/shared/cards/types";
import { compiledEffects, digivolutionRequirementsFor } from "@aegis/shared/effects/data";
import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { alignOfficialCard } from "#api/customCards/suggestion/alignOfficialCard";
import { cardsWithOwnEngineRules } from "#api/customCards/suggestion/cardsWithOwnEngineRules";
import { collectKeywordReminders } from "#api/customCards/suggestion/collectKeywordReminders";
import { collectTimedParts } from "#api/customCards/suggestion/collectTimedParts";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { groupByBody } from "#api/customCards/suggestion/groupByBody";
import { groupByTiming } from "#api/customCards/suggestion/groupByTiming";
import { hasPieceEvidence } from "#api/customCards/suggestion/hasPieceEvidence";
import { learnBodyTemplate } from "#api/customCards/suggestion/learnBodyTemplate";
import { learnClauseTemplate } from "#api/customCards/suggestion/learnClauseTemplate";
import type { ClauseObservation, LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { learnSentencePart } from "#api/customCards/suggestion/learnSentencePart";
import { learnTimingFrame } from "#api/customCards/suggestion/learnTimingFrame";
import { listClauseWords } from "#api/customCards/suggestion/listClauseWords";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";
import type { IndexedWording, SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";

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
    for (const { text, labels } of listTexts(card).flatMap(splitCardText)) {
      const normalizedText = normalizeClauseText(text).toLowerCase();
      const known = wordingByText.get(normalizedText);
      if (known !== undefined) {
        known.cardIds.push(cardId);
        continue;
      }
      const words = listClauseWords(text);
      const wording = { text, cardIds: [cardId], wordCount: words.size, labels: labels.join() };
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
  const timingFrames = new Map<string, TimingFrame>();
  await runInSlices([...groupByTiming(templates)], ([timing, group]) => {
    const frame = learnTimingFrame(group);
    if (frame !== undefined) {
      timingFrames.set(timing, frame);
    }
  });
  const bodyTemplates = new Map<string, LearnedTemplate>();
  await runInSlices([...groupByBody({ templates, timingFrames })], ([key, group]) => {
    const template = learnBodyTemplate(group);
    if (template !== undefined) {
      bodyTemplates.set(key, template);
    }
  });
  const partObservations = new Map<string, ClauseObservation[]>();
  await runInSlices([...templates], ([templateKey, { wordings: known }]) => {
    collectTimedParts({ groups: partObservations, templateKey, wordings: known, timingFrames, reminders });
  });
  const sentenceParts = new Map<string, LearnedTemplate>();
  await runInSlices([...partObservations], ([key, group]) => {
    const template = learnSentencePart(group);
    if (template !== undefined) {
      sentenceParts.set(key, template);
    }
  });
  return { reminders, officialNames, templates, timingFrames, bodyTemplates, sentenceParts, wordings, wordingsByWord };
}

function listTexts(card: CardDefinition): string[] {
  const { effectText, inheritedEffectText, securityEffectText, optionEffect, linkEffect } = card;
  return [effectText, inheritedEffectText, securityEffectText, optionEffect, linkEffect].filter(
    (text) => text !== undefined,
  );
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
