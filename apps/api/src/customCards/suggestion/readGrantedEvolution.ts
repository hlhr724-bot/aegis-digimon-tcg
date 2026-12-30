import { normalizeClauseText } from "#api/customCards/suggestion/normalizeClauseText";
import type { ScriptPiece } from "#api/customCards/suggestion/ScriptPiece";

const fixedGrant =
  /^\[(all turns|your turn)\]\s*(?:while you have a tamer with \[([^[\]]+)\] in its text,\s*)?this digimon (?:can|may) digivolve into an? \[([^[\]]+)\] trait digimon card(?: (?:in|from) (?:your|the) (hand))? for a (?:digivolution |memory )?cost of (\d+),?\s*ignoring (?:its )?digivolution requirements\.?$/i;

export function readGrantedEvolution(text: string): ScriptPiece | undefined {
  const line = normalizeClauseText(text);
  const [, timing, condition, trait, hand, cost] = fixedGrant.exec(line) ?? [];
  if (!trait?.trim() || !cost || (condition !== undefined && !condition.trim())) {
    return undefined;
  }
  return {
    effects: [],
    baseGrantedDigivolve: [
      {
        target: { traits: [trait.trim()] },
        cost: Number(cost),
        ignoreRequirements: true,
        ...(timing?.toLowerCase() === "all turns" && { allTurns: true }),
        ...(hand && { sourceZones: ["hand"] }),
        ...(condition && { condition: { kind: "tamerHasText", text: condition.trim() } }),
      },
    ],
  };
}
