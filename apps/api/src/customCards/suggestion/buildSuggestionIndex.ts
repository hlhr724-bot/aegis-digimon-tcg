import { setImmediate as yieldToEventLoop } from "node:timers/promises";
import type { CardDefinition } from "@aegis/shared/cards/types";
import { compiledEffects, digivolutionRequirementsFor } from "@aegis/shared/effects/data";
import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { alignProvenClauses } from "#api/customCards/suggestion/alignProvenClauses";
import { collectKeywordReminders } from "#api/customCards/suggestion/collectKeywordReminders";
import { collectTimedParts } from "#api/customCards/suggestion/collectTimedParts";
import { collectTokenFacts } from "#api/customCards/suggestion/collectTokenFacts";
import { findReviewedClause } from "#api/customCards/suggestion/findReviewedClause";
import { getSuggestionCatalog } from "#api/customCards/suggestion/getSuggestionCatalog";
import { getTemplateKey } from "#api/customCards/suggestion/getTemplateKey";
import { groupByBody } from "#api/customCards/suggestion/groupByBody";
import { groupByTiming } from "#api/customCards/suggestion/groupByTiming";
import { learnBodyTemplate } from "#api/customCards/suggestion/learnBodyTemplate";
import { learnClauseTemplate } from "#api/customCards/suggestion/learnClauseTemplate";
import type { ClauseObservation, LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { learnSentencePart } from "#api/customCards/suggestion/learnSentencePart";
import { learnSlotMeanings } from "#api/customCards/suggestion/learnSlotMeanings";
import { learnTimingFrame } from "#api/customCards/suggestion/learnTimingFrame";
import { listClauseWords } from "#api/customCards/suggestion/listClauseWords";
import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import { readClauseTemplate } from "#api/customCards/suggestion/readClauseTemplate";
import { removeColorWords } from "#api/customCards/suggestion/removeColorWords";
import { reviewedDerivedRules } from "#api/customCards/suggestion/reviewedDerivedRules";
import { restateEffect } from "#api/customCards/suggestion/restateEffect";
import { splitCardText } from "#api/customCards/suggestion/splitCardText";
import type { IndexedWording, SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";
import type { TimingFrame } from "#api/customCards/suggestion/TimingFrame";

const sliceDurationMs = 8;

export async function buildSuggestionIndex(): Promise<SuggestionIndex> {
  const { cards, names: officialNames } = getSuggestionCatalog();
  const runInSlices = createSlicedRunner();
  const reminders = new Set<string>();
  await runInSlices(cards, (card) => {
    const texts = listTexts(card);
    for (const reminder of [...collectKeywordReminders(texts), ...collectTokenFacts(texts)]) {
      reminders.add(reminder);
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
    const alignedClauses = alignProvenClauses({
      definition: card,
      effects: (compiledEffects[cardId]?.effects ?? []).map((effect) => restateEffect({ effect, definition: card })),
      digivolutionRequirement: digivolutionRequirementsFor(cardId),
      reminders,
    });
    for (const { section, text, piece } of alignedClauses) {
      const { template, values } = readClauseTemplate({ text, reminders });
      const derived = findReviewedClause({ reviewed: reviewedDerivedRules[cardId], text });
      addToGroup({
        groups: observations,
        key: getTemplateKey({ section, template }),
        item: { cardId, values, piece, ...(derived && { derived }) },
      });
    }
  });

  const templates = new Map<string, LearnedTemplate>();
  await runInSlices([...observations], ([key, group]) => {
    templates.set(key, learnClauseTemplate(group));
  });
  const slotMeanings = new Map<string, Map<string, number>>();
  await runInSlices([...templates], ([templateKey, { wordings: known }]) => {
    learnSlotMeanings({ templateKey, wordings: known, meanings: slotMeanings });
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
  const keysByColorlessKey = new Map<string, string[]>();
  await runInSlices([...templates.keys(), ...bodyTemplates.keys(), ...sentenceParts.keys()], (key) => {
    const colorlessKey = removeColorWords(key);
    if (colorlessKey !== key) {
      addToGroup({ groups: keysByColorlessKey, key: colorlessKey, item: key });
    }
  });
  return {
    reminders,
    officialNames,
    templates,
    slotMeanings,
    timingFrames,
    bodyTemplates,
    sentenceParts,
    keysByColorlessKey,
    wordings,
    wordingsByWord,
  };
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
