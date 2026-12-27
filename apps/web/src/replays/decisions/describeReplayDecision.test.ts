import { expect, it } from "vitest";
import type { ReplayDecision } from "@aegis/shared/replays/ReplayDecision";
import type { Translate } from "@/i18n/translationTypes";
import { describeReplayDecision } from "@/replays/decisions/describeReplayDecision";

const t: Translate = (key, params) => (params ? `${key} ${JSON.stringify(params)}` : key);
const getCardName = (cardId: string) => `name:${cardId}`;

function optionalDecision(promptText: string, accept: boolean, options?: object): ReplayDecision {
  return {
    request: { decisionId: "d", seat: 0, kind: "optional", promptText, sourceCardId: "EX13-018", options },
    response: { kind: "optional", accept },
  } as unknown as ReplayDecision;
}

it("names the card that asks a short optional question", () => {
  const description = describeReplayDecision({
    decision: optionalDecision("Digivolve", false),
    states: [],
    getCardName,
    t,
  });

  expect(description).toEqual({
    question: "name:EX13-018 — Digivolve",
    answer: "replay.decision.no",
    cardIds: ["EX13-018"],
    choices: { ordered: false, items: [{ text: "replay.decision.no" }] },
    notChosen: [],
  });
});

it("shows the whole effect for an optional question", () => {
  const description = describeReplayDecision({
    decision: optionalDecision("Digivolve", true, { effectText: "[Your Turn]\n This Digimon may digivolve." }),
    states: [],
    getCardName,
    t,
  });

  expect(description.question).toBe("name:EX13-018 — [Your Turn] This Digimon may digivolve");
});

it("prefers the asking sentence over the whole effect", () => {
  const description = describeReplayDecision({
    decision: optionalDecision("Digivolve", true, {
      effectText: "[Main] Draw 1. Then, you may digivolve.",
      effectTextEmphasis: "Then, you may digivolve.",
    }),
    states: [],
    getCardName,
    t,
  });

  expect(description.question).toBe("name:EX13-018 — Then, you may digivolve");
});

it("names the Assembly card when no materials were chosen", () => {
  const decision = {
    request: {
      decisionId: "d",
      seat: 0,
      kind: "selectCards",
      promptText: "Examon",
      sourceCardId: "EX13-045",
      options: { assemblyCardId: "EX13-044" },
    },
    response: { kind: "selectCards", instanceIds: [] },
  } as unknown as ReplayDecision;

  expect(describeReplayDecision({ decision, states: [], getCardName, t })).toEqual({
    question: 'overlay.assemblyTitle {"name":"name:EX13-044"}',
    answer: "overlay.assemblyPlayWithout",
    cardIds: [],
    choices: { ordered: false, items: [{ text: "overlay.assemblyPlayWithout" }] },
    notChosen: [],
  });
});

it("shows the effect when a selection prompt only names its card", () => {
  const decision = {
    request: {
      decisionId: "d",
      seat: 0,
      kind: "selectCards",
      promptText: "name:EX13-045",
      sourceCardId: "EX13-045",
      options: { effectText: "[Your Turn] Choose 1 card." },
    },
    response: { kind: "selectCards", instanceIds: [] },
  } as unknown as ReplayDecision;

  expect(describeReplayDecision({ decision, states: [], getCardName, t }).question).toBe(
    "name:EX13-045 — [Your Turn] Choose 1 card",
  );
});

it("lists ordered cards one per row", () => {
  const decision = {
    request: {
      decisionId: "d",
      seat: 0,
      kind: "orderCards",
      promptText: "Choose the card order",
      options: {
        visibleCards: [
          { instanceId: "a", cardId: "LM-029" },
          { instanceId: "b", cardId: "ST22-04" },
        ],
      },
    },
    response: { kind: "orderCards", order: ["b", "a"] },
  } as unknown as ReplayDecision;

  const list = {
    ordered: true,
    items: [
      { cardId: "ST22-04", text: "name:ST22-04" },
      { cardId: "LM-029", text: "name:LM-029" },
    ],
  };
  expect(describeReplayDecision({ decision, states: [], getCardName, t })).toEqual({
    question: "Choose the card order",
    answer: "",
    cardIds: ["ST22-04", "LM-029"],
    choices: list,
    list,
    notChosen: [],
  });
});

it("keeps a single selected card inline", () => {
  const decision = {
    request: {
      decisionId: "d",
      seat: 0,
      kind: "selectCards",
      promptText: "Choose 1 card",
      options: { visibleCards: [{ instanceId: "a", cardId: "ST22-03" }] },
    },
    response: { kind: "selectCards", instanceIds: ["a"] },
  } as unknown as ReplayDecision;

  const description = describeReplayDecision({ decision, states: [], getCardName, t });

  expect(description.answer).toBe("name:ST22-03");
  expect(description.list).toBeUndefined();
});

it("names the options that were not picked", () => {
  const decision = {
    request: {
      decisionId: "d",
      seat: 0,
      kind: "chooseOption",
      promptText: "Choose 1",
      options: { choices: ["Draw 1", "Gain 1 memory", "Decline"] },
    },
    response: { kind: "chooseOption", optionIndex: 1 },
  } as unknown as ReplayDecision;

  expect(describeReplayDecision({ decision, states: [], getCardName, t }).notChosen).toEqual([
    { text: "Draw 1" },
    { text: "Decline" },
  ]);
});

function orderedTriggers(response: object): ReplayDecision {
  return {
    request: {
      decisionId: "d",
      seat: 0,
      kind: "orderTriggers",
      promptText: "Choose the next pending effect to resolve.",
      options: {
        triggerKeys: ["barbamon", "boogiemon"],
        triggerCardIds: ["EX14-054", "EX14-045"],
        triggerTimings: ["AllTurns", "AllTurns"],
        triggerDescriptions: [
          "[All Turns] [Once Per Turn] When your opponent's hand is trashed from, you may delete all of their lowest level Digimon.\n＜Assembly -5＞ 3 [Greed] trait cards w/different levels.",
          "[All Turns] [Once Per Turn] When your opponent's hand is trashed from, ＜Draw 1＞.",
        ],
        triggerIsInherited: [false, false],
      },
    },
    response: { kind: "orderTriggers", order: [], ...response },
  } as unknown as ReplayDecision;
}

const barbamonEffect =
  "[All Turns] [Once Per Turn] When your opponent's hand is trashed from, you may delete all of their lowest level Digimon.";
const boogiemonEffect = "[All Turns] [Once Per Turn] When your opponent's hand is trashed from, ＜Draw 1＞.";

it("shows which effect was accepted when a card has several", () => {
  const decision = orderedTriggers({ orderIndexes: [0], optionalAnswersByIndex: [true] });
  const description = describeReplayDecision({ decision, states: [], getCardName, t });

  expect(description.choices.items).toEqual([
    { cardId: "EX14-054", text: "name:EX14-054 (replay.decision.yes)", effect: barbamonEffect },
  ]);
  expect(description.answer).toBe(`name:EX14-054 (replay.decision.yes) — ${barbamonEffect}`);
});

it("shows the effect of every trigger in the chosen order", () => {
  const decision = orderedTriggers({ orderIndexes: [1, 0], optionalAnswersByIndex: [false] });

  expect(describeReplayDecision({ decision, states: [], getCardName, t }).list?.items).toEqual([
    { cardId: "EX14-045", text: "name:EX14-045", effect: boogiemonEffect },
    { cardId: "EX14-054", text: "name:EX14-054 (replay.decision.no)", effect: barbamonEffect },
  ]);
});

it("shows the inherited text when the accepted effect is inherited", () => {
  const decision = {
    request: {
      decisionId: "d",
      seat: 0,
      kind: "orderTriggers",
      promptText: "Choose the next pending effect to resolve.",
      options: {
        triggerKeys: ["boogiemon"],
        triggerCardIds: ["EX14-045"],
        triggerTimings: ["AllTurns"],
        triggerIsInherited: [true],
      },
    },
    response: { kind: "orderTriggers", order: ["boogiemon"], optionalAnswers: { boogiemon: true } },
  } as unknown as ReplayDecision;

  expect(describeReplayDecision({ decision, states: [], getCardName, t }).choices.items[0]?.effect).toContain(
    "by deleting 1 of your other Digimon, it doesn't leave",
  );
});
