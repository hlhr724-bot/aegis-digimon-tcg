import { beforeAll, describe, expect, it, vi } from "vitest";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";
import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { canonicalizeScript } from "#api/customCards/suggestion/canonicalizeScript";
import { findBodyActions } from "#api/customCards/suggestion/findBodyActions";
import { findCombinedScript } from "#api/customCards/suggestion/findCombinedScript";
import { getBodyKey } from "#api/customCards/suggestion/getBodyKey";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { groupByBody } from "#api/customCards/suggestion/groupByBody";
import { groupByTiming } from "#api/customCards/suggestion/groupByTiming";
import { hasSameClauseValue } from "#api/customCards/suggestion/hasSameClauseValue";
import { learnBodyTemplate } from "#api/customCards/suggestion/learnBodyTemplate";
import type { LearnedTemplate, LearnedWording } from "#api/customCards/suggestion/LearnedTemplate";
import { learnTimingFrame } from "#api/customCards/suggestion/learnTimingFrame";
import { splitClauseChain } from "#api/customCards/suggestion/splitClauseChain";
import { splitTemplateKey } from "#api/customCards/suggestion/splitTemplateKey";
import type { SuggestionIndex } from "#api/customCards/suggestion/SuggestionIndex";

vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

type Sentence = { templateKey: string; timing: string; labels: string; body: string; wording: LearnedWording };
type RoundTrip = { sentence: Sentence; isChain: boolean; isExact: boolean };

let roundTrips: RoundTrip[];

beforeAll(async () => {
  const index = await getSuggestionIndex();
  const sentences = listSentences(index.templates);
  const sentencesByBody = new Map<string, Sentence[]>();
  for (const sentence of sentences) {
    addToGroup({ groups: sentencesByBody, key: sentence.body, item: sentence });
  }
  const wordingsByTiming = groupByTiming(index.templates);

  function hideSentence(hidden: Sentence): SuggestionIndex {
    const isHidden = ({ labels, body, wording }: Omit<Sentence, "timing">): boolean =>
      labels === hidden.labels &&
      body === hidden.body &&
      wording.values.length === hidden.wording.values.length &&
      wording.values.every((value, slot) => hasSameClauseValue(value, hidden.wording.values[slot]));
    const hiddenWordings = new Set(
      (sentencesByBody.get(hidden.body) ?? []).filter(isHidden).map(({ wording }) => wording),
    );
    const isVisible = (wording: LearnedWording): boolean => !hiddenWordings.has(wording);
    return {
      ...index,
      templates: createLookup((key) => {
        const template = index.templates.get(key);
        return template && { ...template, wordings: template.wordings.filter(isVisible) };
      }),
      timingFrames: createLookup((timing) => learnTimingFrame((wordingsByTiming.get(timing) ?? []).filter(isVisible))),
      bodyTemplates: createLookup((key) => {
        const body = key.slice(key.indexOf(":") + 1);
        if (body !== hidden.body) {
          return index.bodyTemplates.get(key);
        }
        const templates = (sentencesByBody.get(body) ?? [])
          .filter(({ wording }) => isVisible(wording))
          .map(({ templateKey, wording }): [string, LearnedTemplate] => [
            templateKey,
            { wordings: [wording], bindings: undefined },
          ]);
        return learnBodyTemplate(groupByBody({ templates, timingFrames: index.timingFrames }).get(key) ?? []);
      }),
    };
  }

  roundTrips = sentences.flatMap((sentence): RoundTrip[] => {
    const { templateKey, body, timing, wording } = sentence;
    const { values } = wording;
    const template = splitTemplateKey(templateKey).body;
    const hasOtherSource = (sentencesByBody.get(body)?.length ?? 0) > 1;
    if (!hasOtherSource && splitClauseChain({ template, values: [...values] }) === undefined) {
      return [];
    }
    const visibleIndex = hideSentence(sentence);
    const section =
      [CustomTextSection.SECURITY, CustomTextSection.OPTION, CustomTextSection.LINK].find(({ value }) =>
        timing.startsWith(value),
      )?.value ?? CustomTextSection.EFFECT.value;
    const found = findCombinedScript({ index: visibleIndex, section, text: printSentence(sentence) });
    if (found === undefined || !validateCustomScript({ effects: found.piece.effects }).isValid) {
      return [];
    }
    const frame = visibleIndex.timingFrames.get(timing);
    const shared = frame && visibleIndex.bodyTemplates.get(getBodyKey({ group: frame.group, body }));
    const isChain = shared === undefined || findBodyActions({ template: shared, values }) === undefined;
    return [{ sentence, isChain, isExact: formatRules(found.piece) === formatRules(wording.piece) }];
  });
});

function listSentences(templates: SuggestionIndex["templates"]): Sentence[] {
  return [...templates].flatMap(([templateKey, { wordings }]) => {
    const { timing, hasLabels, body } = splitTemplateKey(templateKey);
    const labels = timing.slice(timing.indexOf(":") + 1);
    const normalizedBody = body.replaceAll(">.", ">");
    return hasLabels
      ? wordings
          .filter(({ piece }) => piece.effects.length > 0)
          .map((wording) => ({ templateKey, timing, labels, body: normalizedBody, wording }))
      : [];
  });
}

function createLookup<Value>(get: (key: string) => Value | undefined): ReadonlyMap<string, Value> {
  return { get } as ReadonlyMap<string, Value>;
}

function printSentence({ templateKey, wording }: Sentence): string {
  let slot = 0;
  return templateKey.slice(templateKey.indexOf(":") + 1).replace(/#|\[\*\]/g, (token) => {
    const value = wording.values[slot];
    slot += 1;
    return token === "#" ? String(value) : `[${String(value)}]`;
  });
}

function formatRules(piece: unknown): string {
  return JSON.stringify(canonicalizeScript(piece));
}

describe("rebuilding official sentences from other official cards", () => {
  it("gives a known body the right script under another timing", () => {
    const results = roundTrips.filter(({ isChain }) => !isChain);
    expect(results.length).toBeGreaterThan(300);
    expect(getExactShare(results)).toBeGreaterThanOrEqual(0.95);
  });

  it("gives a chain of known parts the script official cards use", () => {
    const results = roundTrips.filter(({ isChain }) => isChain);
    expect(results.length).toBeGreaterThan(25);
    expect(getExactShare(results)).toBeGreaterThanOrEqual(0.95);
  });
});

function getExactShare(results: readonly RoundTrip[]): number {
  return results.filter(({ isExact }) => isExact).length / results.length;
}
