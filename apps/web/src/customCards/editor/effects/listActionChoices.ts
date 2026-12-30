import type { CustomScriptRules } from "@aegis/shared/customCards/script/CustomScriptRules";
import { listCustomScriptActions } from "@aegis/shared/customCards/script/listCustomScriptActions";
import { readCustomScript } from "@aegis/shared/customCards/script/readCustomScript";
import { renderReadbackSegments } from "@aegis/shared/customCards/script/renderReadbackSegments";
import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { Target } from "@aegis/shared/effects/ir/filters/filter";
import { capitalizeFirst } from "@/customCards/editor/effects/capitalizeFirst";
import { getReadbackText } from "@/customCards/editor/effects/getReadbackText";
import type { ReadbackMessages } from "@/customCards/editor/effects/ReadbackMessages";
import type { Translate, TranslationKey } from "@/i18n/translationTypes";

type Params = { messages: ReadbackMessages; t: Translate; rules?: CustomScriptRules };
type SetAction =
  | { kind: "PlayCustomToken"; customTokens: string[]; count: number; payCost: boolean }
  | { kind: "GainCustomKeyword"; target: Target; customKeyword: string; duration: "forTheTurn" };
type ActionChoice = { value: string; label: string; note: string; action: Action };
type CommonAction = { kind: string; labelKey: TranslationKey; action?: Action };

const OPPONENT_DIGIMON: Target = { filter: { controller: "opponent", kind: ["Digimon"] }, count: 1 };
const OWN_DIGIMON: Target = { filter: { controller: "mine", kind: ["Digimon"] }, count: 1 };

const COMMON_ACTIONS: readonly CommonAction[] = [
  { kind: "Draw", labelKey: "customCards.editor.actionName.draw" },
  {
    kind: "Delete",
    labelKey: "customCards.editor.actionName.delete",
    action: { kind: "Delete", target: OPPONENT_DIGIMON },
  },
  {
    kind: "ModifyDP",
    labelKey: "customCards.editor.actionName.modifyDp",
    action: { kind: "ModifyDP", target: OPPONENT_DIGIMON, amount: -2000, duration: "forTheTurn" },
  },
  { kind: "GainMemory", labelKey: "customCards.editor.actionName.gainMemory" },
  {
    kind: "Suspend",
    labelKey: "customCards.editor.actionName.suspend",
    action: { kind: "Suspend", target: OPPONENT_DIGIMON },
  },
  {
    kind: "Unsuspend",
    labelKey: "customCards.editor.actionName.unsuspend",
    action: { kind: "Unsuspend", target: OWN_DIGIMON },
  },
  {
    kind: "Return",
    labelKey: "customCards.editor.actionName.return",
    action: { kind: "Return", target: OPPONENT_DIGIMON, to: "hand" },
  },
  {
    kind: "Trash",
    labelKey: "customCards.editor.actionName.trash",
    action: { kind: "Trash", target: { filter: { controller: "mine", zone: "hand" }, count: 1 } },
  },
  {
    kind: "GainKeyword",
    labelKey: "customCards.editor.actionName.gainKeyword",
    action: { kind: "GainKeyword", target: OWN_DIGIMON, keyword: { keyword: "Blocker" }, duration: "forTheTurn" },
  },
  {
    kind: "Restrict",
    labelKey: "customCards.editor.actionName.restrict",
    action: {
      kind: "Restrict",
      target: OPPONENT_DIGIMON,
      restriction: "unsuspend",
      duration: "untilOpponentTurnEnd",
    },
  },
  { kind: "PlayWithoutCost", labelKey: "customCards.editor.actionName.play" },
  {
    kind: "DeDigivolve",
    labelKey: "customCards.editor.actionName.deDigivolve",
    action: { kind: "DeDigivolve", target: OPPONENT_DIGIMON, amount: 1 },
  },
  {
    kind: "TrashDigivolution",
    labelKey: "customCards.editor.actionName.trashDigivolution",
    action: { kind: "TrashDigivolution", target: OPPONENT_DIGIMON, amount: 1, fromTop: false },
  },
  {
    kind: "SecurityManipulation",
    labelKey: "customCards.editor.actionName.security",
    action: { kind: "SecurityManipulation", op: "trashTop", controller: "opponent", amount: 1 },
  },
  {
    kind: "RevealAdd",
    labelKey: "customCards.editor.actionName.reveal",
    action: {
      kind: "RevealAdd",
      revealCount: 3,
      add: [{ count: 1, filter: { controller: "mine", kind: ["Digimon"] }, to: "hand" }],
      rest: "deckBottom",
    },
  },
  { kind: "Digivolve", labelKey: "customCards.editor.actionName.digivolve" },
  { kind: "PlaceUnder", labelKey: "customCards.editor.actionName.placeUnder" },
  { kind: "Attack", labelKey: "customCards.editor.actionName.attack" },
  { kind: "SubTrigger", labelKey: "customCards.editor.actionName.subTrigger" },
  { kind: "Replacement", labelKey: "customCards.editor.actionName.replacement" },
];

function toScriptAction(action: SetAction): Action {
  return action as unknown as Action;
}

function listSetActions({ keywordNames = [], tokenNames = [] }: CustomScriptRules): CommonAction[] {
  return [
    ...tokenNames.slice(0, 1).map((name): CommonAction => ({
      kind: "PlayCustomToken",
      labelKey: "customCards.editor.actionName.playToken",
      action: toScriptAction({ kind: "PlayCustomToken", customTokens: [name], count: 1, payCost: false }),
    })),
    ...keywordNames.slice(0, 1).map((name): CommonAction => ({
      kind: "GainCustomKeyword",
      labelKey: "customCards.editor.actionName.gainSetKeyword",
      action: toScriptAction({
        kind: "GainCustomKeyword",
        target: OWN_DIGIMON,
        customKeyword: name,
        duration: "forTheTurn",
      }),
    })),
  ];
}

export function listActionChoices({ messages, t, rules = {} }: Params): ActionChoice[] {
  const commonActions = [...COMMON_ACTIONS, ...listSetActions(rules)];
  const examples = new Map<string, Action>(listCustomScriptActions().map(({ kind, action }) => [kind, action]));
  const kinds = new Set([...commonActions.map(({ kind }) => kind), ...examples.keys()]);
  return [...kinds].flatMap((kind) => {
    const known = commonActions.find((entry) => entry.kind === kind);
    const action = known?.action ?? examples.get(kind);
    if (action === undefined) {
      return [];
    }
    const { effects } = readCustomScript({ effects: [{ trigger: "Main", actions: [action] }] });
    const name = renderReadbackSegments({ segments: [{ type: "name", name: kind }] })
      .map(({ text }) => text)
      .join("");
    return [
      {
        value: kind,
        label: known ? t(known.labelKey) : capitalizeFirst(name),
        note: getReadbackText({ segments: effects[0]?.actions[0]?.segments ?? [], messages }),
        action,
      },
    ];
  });
}
