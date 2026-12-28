import type { Action } from "#shared/effects/ir/actions/action";
import type { Target } from "#shared/effects/ir/filters/filter";

export interface ByHandTool {
  label: string;
  action: Action;
}

const anyDigimon: Target = { filter: { controller: "any", kind: ["Digimon"] }, count: 1, upTo: true };
const anyFieldCard: Target = { filter: { controller: "any", kind: ["Digimon", "Tamer"] }, count: 1, upTo: true };

export const byHandTools: readonly ByHandTool[] = [
  { label: "Draw 1 card", action: { kind: "Draw", controller: "mine", amount: 1 } },
  { label: "Gain 1 memory", action: { kind: "GainMemory", amount: 1 } },
  { label: "Lose 1 memory", action: { kind: "GainMemory", amount: -1 } },
  { label: "Suspend 1 card", action: { kind: "Suspend", target: anyFieldCard } },
  { label: "Unsuspend 1 card", action: { kind: "Unsuspend", target: anyFieldCard } },
  { label: "Delete 1 Digimon", action: { kind: "Delete", target: anyDigimon } },
  {
    label: "Give 1 Digimon +1000 DP for the turn",
    action: { kind: "ModifyDP", target: anyDigimon, amount: 1000, duration: "forTheTurn" },
  },
  {
    label: "Give 1 Digimon -1000 DP for the turn",
    action: { kind: "ModifyDP", target: anyDigimon, amount: -1000, duration: "forTheTurn" },
  },
  {
    label: "Return 1 card on the field to its owner's hand",
    action: { kind: "Return", target: anyFieldCard, to: "hand" },
  },
  {
    label: "Return 1 card on the field to the bottom of its owner's deck",
    action: { kind: "Return", target: anyFieldCard, to: "deckBottom" },
  },
  {
    label: "Trash 1 card from your hand",
    action: { kind: "Trash", target: { filter: { controller: "mine", zone: "hand" }, count: 1, upTo: true } },
  },
  {
    label: "Trash the top card of your deck",
    action: { kind: "TrashTopDeck", controller: "mine", amount: 1 },
  },
  {
    label: "Add 1 card from your trash to your hand",
    action: {
      kind: "Return",
      target: { filter: { controller: "mine", zone: "trash" }, count: 1, upTo: true },
      to: "hand",
    },
  },
  {
    label: "Play 1 card from your hand or trash without paying the cost",
    action: {
      kind: "PlayWithoutCost",
      target: { filter: { controller: "mine", kind: ["Digimon", "Tamer"] }, count: 1, upTo: true },
      from: ["hand", "trash"],
      payCost: false,
    },
  },
  {
    label: "Trash your top security card",
    action: { kind: "trashSecurityTop", controller: "mine", count: 1 },
  },
  {
    label: "Trash your opponent's top security card",
    action: { kind: "trashSecurityTop", controller: "opponent", count: 1 },
  },
  {
    label: "Add the top card of your deck to your security",
    action: { kind: "Recover", amount: 1 },
  },
];
