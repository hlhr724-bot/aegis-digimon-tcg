import type { EffectTrigger } from "#shared/effects/ir/triggers";

export const customKeywordTriggers = [
  "Static",
  "AllTurns",
  "YourTurn",
  "OpponentsTurn",
  "OnPlay",
  "WhenDigivolving",
  "WhenAttacking",
  "EndOfAttack",
  "WhenBlocked",
  "WhenBattleDeleteOpponent",
  "OnDeletion",
  "Main",
  "StartOfYourTurn",
  "StartOfYourMainPhase",
  "EndOfYourTurn",
  "StartOfOpponentsTurn",
  "StartOfOpponentsMainPhase",
  "EndOfOpponentsTurn",
  "EndOfAllTurns",
] as const satisfies readonly EffectTrigger[];
