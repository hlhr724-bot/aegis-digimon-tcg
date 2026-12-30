// Human-readable summaries of an action or effect, for decisions and logs.

import { getCardDefinition } from "@aegis/shared/cards/registry";
import {
  PRINTED_TIMING_LABELS,
  splitPrintedClauses,
  type Action,
  type CardDefinition,
  type CardEffect,
  type Cost,
  type EffectTrigger,
} from "@aegis/shared";

/**
 * Turn an IR identifier into a readable phrase ("payMemory" -> "Pay memory").
 * Last resort for {@link describeCost} only. {@link describeAction} deliberately does
 * not use it: the client drops a bare identifier prompt and shows the printed clause
 * instead, while a spaced-out identifier ("Cost gated block") reads as card text and
 * reaches the player.
 */
export function humanizeIdentifier(identifier: string): string {
  const words = identifier.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(" ");
  const [first = "", ...rest] = words;
  const head = first.charAt(0).toUpperCase() + first.slice(1);
  return [head, ...rest.map((word) => (word.length > 2 ? word.toLowerCase() : word))].join(" ");
}

/**
 * The IR's `raw` fields normally carry the card's printed clause, but some compiled
 * cards store an internal identifier there instead (a Replacement whose `raw` is its
 * event name, "wouldBeDeleted"). Prompts must never show one, so this returns the text
 * only when it reads as printed card text, and `undefined` when it is an identifier.
 */
export function printedClause(raw: string | undefined): string | undefined {
  const text = raw?.trim();
  if (text === undefined || text === "") return undefined;
  return /^[a-z][A-Za-z0-9]*$/.test(text) ? undefined : text;
}

/**
 * Whether a description is engine bookkeeping rather than card text: a bare event or IR name
 * ("whenPlayed"), an IR call ("GainTriggeredEffect(whenSuspended)"), a runtime id ("perm-4"),
 * or one of the engine's own watcher labels. Players must never read one.
 */
export function isInternalDescription(text: string): boolean {
  return (
    /^[a-z][A-Za-z0-9]*$/.test(text.trim()) ||
    /\b[A-Z][A-Za-z]+\(/.test(text) ||
    /\b(?:perm|ir)-\d+\b/.test(text) ||
    /\blater entrant\b|\bentrant granted effect\b/.test(text)
  );
}

/** A trigger or watcher event as players read it: "On Deletion", "When suspended". */
export function triggerLabel(trigger: string): string {
  return PRINTED_TIMING_LABELS[trigger as EffectTrigger] ?? humanizeIdentifier(trigger);
}

/**
 * What players read for a watcher that carries a grant on to permanents entering later: the
 * granting clause as printed, else a sentence naming the card.
 */
export function laterEntrantGrantClause(activeEffectText: string | undefined, definition: CardDefinition): string {
  return (
    printedOnCard(activeEffectText, definition) ??
    `${definition.nameEn}: its effect also applies to a Digimon that entered later`
  );
}

/** The clause a granting text quotes ("gain “[On Deletion] ...”"), when it quotes exactly one. */
export function quotedGrantedClause(text: string | undefined): string | undefined {
  const quoted = [...(text ?? "").matchAll(/[“"]([^“”"]+)[”"]/g)]
    .map((match) => match[1]!.trim())
    .filter((clause) => clause !== "");
  return quoted.length === 1 ? quoted[0] : undefined;
}

type PrintedBoxes = Pick<CardDefinition, "effectText" | "inheritedEffectText" | "securityEffectText">;

const normalizeText = (text: string) => text.replace(/\s+/g, " ").trim();

/** `text` when it is a verbatim part of the card's printed boxes, not an engine summary of it. */
export function printedOnCard(text: string | undefined, definition: PrintedBoxes): string | undefined {
  const clause = printedClause(text);
  if (clause === undefined) return undefined;
  const boxes = [definition.effectText, definition.inheritedEffectText, definition.securityEffectText];
  return boxes.some((box) => box !== undefined && normalizeText(box).includes(normalizeText(clause)))
    ? clause
    : undefined;
}

/**
 * The one printed line of a box that reads as a watcher ("When this card is trashed from the
 * hand, ..."), possibly behind timing brackets. Undefined when the box has none or several.
 */
export function soleWatcherLine(box: string | undefined): string | undefined {
  const lines = (box ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^(?:\[[^\]]+\]\s*)*When\b/i.test(line));
  return lines.length === 1 ? lines[0] : undefined;
}

/** The unambiguous activation clause printed in a linked card's own box. */
export function soleLinkingClause(box: string | undefined): string | undefined {
  const clauses = splitPrintedClauses(box).filter((clause) => clause.labels.has("When Linking"));
  return clauses.length === 1 ? clauses[0]!.text : undefined;
}

const costVerbByKind: Partial<Record<Cost["kind"], string>> = {
  trash: "Trash",
  suspend: "Suspend",
  unsuspend: "Unsuspend",
  return: "Return",
  place: "Place",
  deleteOwn: "Delete",
  reveal: "Reveal",
};

/** Short human description of an activation cost for an optional prompt / log. */
export function describeCost(cost: Cost): string {
  const printed = printedClause(cost.raw);
  if (printed !== undefined) return printed;
  if (cost.kind === "compound" && cost.costs?.length) return cost.costs.map(describeCost).join(" and ");
  if (cost.kind === "payMemory" && cost.memory !== undefined) return `Pay ${cost.memory} memory`;
  const verb = costVerbByKind[cost.kind];
  const count = cost.target?.count;
  if (verb !== undefined && count !== undefined) {
    const zone = cost.target?.filter?.zone;
    const upTo = cost.target?.upTo ? "up to " : "";
    return `${verb} ${upTo}${String(count)} card(s)${zone === "hand" ? " from hand" : ""}`;
  }
  return humanizeIdentifier(cost.kind);
}

/**
 * Short human description of an action for an optional prompt / log.
 *
 * A printed `raw` sub-clause wins, so a card whose effect asks twice ("You may delete...
 * Then, by returning 3 cards..., ＜Recovery +1＞") prompts each question with its own
 * sentence. An unmapped kind falls through as its bare identifier, which the client
 * replaces with its generic prompt over the printed clause.
 */
/**
 * The Cost object an action pays before resolving. Digivolve-style actions carry a
 * numeric memory `cost` that is part of the evolution, not a paid Cost, so it is excluded.
 */
function actionPaidCost(action: Action): Cost | undefined {
  if (!("cost" in action) || action.kind === "CostGatedBlock") return undefined;
  const cost: unknown = action.cost;
  return typeof cost === "object" && cost !== null && "kind" in cost ? (cost as Cost) : undefined;
}

export function describeAction(action: Action): string {
  const printed = action.kind === "RawUnparsed" ? undefined : printedClause(action.raw);
  if (printed !== undefined) return printed;
  const cost = actionPaidCost(action);
  const body = describeActionBody(action);
  // Preserve the bare-kind sentinel so the client can use the printed clause.
  // A cost prefix would make an internal kind look like readable card text.
  if (body === action.kind) return body;
  return cost === undefined ? body : `By paying: ${describeCost(cost)} → ${body}`;
}

/** Tail of a play/use label: free, cost reduced, or paid in full. */
function describePlayCost(payCost: boolean, reduceCostBy: number | undefined): string {
  if (!payCost) return "without paying the cost";
  if (reduceCostBy !== undefined && reduceCostBy > 0) return `with the cost reduced by ${reduceCostBy}`;
  return "by paying its cost";
}

function describePlayToken(action: Extract<Action, { kind: "PlayToken" }>): string {
  const count = action.count ?? action.amount ?? 1;
  const first = action.token ?? action.tokens[0];
  const tokenName = typeof first === "string" ? first : first?.name;
  const name = tokenName && (getCardDefinition(tokenName)?.nameEn ?? tokenName);
  return name === undefined ? `Play ${count} token(s)` : `Play ${count} [${name}] token(s)`;
}

/** The printed wording of a restriction, so a modal bullet never shows the IR identifier. */
const restrictionPhrases: Record<string, string> = {
  attack: "can't attack",
  attackPlayers: "can't attack players",
  cantAttackDigimon: "can't attack Digimon",
  attackOnlySuspendedDigimon: "can only attack suspended Digimon",
  block: "can't block",
  cantBeBlocked: "can't be blocked",
  suspend: "can't suspend",
  unsuspend: "doesn't unsuspend",
  unsuspendDuringOwnUnsuspendPhase: "doesn't unsuspend during the unsuspend phase",
  unsuspendDuringUnsuspendPhase: "doesn't unsuspend during the unsuspend phase",
  beDeletedInBattle: "can't be deleted in battle",
  beDeleted: "can't be deleted",
  beTrashed: "can't be trashed",
  beReturned: "can't be returned",
  leaveBattleAreaExceptByDeletion: "can't leave the battle area except by deletion",
  digivolve: "can't digivolve",
  digivolveToLevel7: "can't digivolve into level 7",
  attackTargetChange: "can't change attack targets",
  cantBeAttacked: "can't be attacked",
  dpImmune: "is unaffected by DP changes",
  beAffected: "is unaffected by effects",
  cantBeDeDigivolved: "can't be de-digivolved",
};

function describeRestriction(restriction: string): string {
  const phrase = restrictionPhrases[restriction];
  return phrase === undefined ? "Apply a restriction" : `Target ${phrase}`;
}

function describeActionBody(action: Action): string {
  switch (action.kind) {
    case "Draw":
      return `Draw ${action.amount}`;
    case "Attack":
      return action.raw ?? (action.target.isSelf ? "Attack with this Digimon" : "Attack with a Digimon");
    case "Delete":
      return action.raw ?? `Delete ${String(action.target.count)} target(s)`;
    case "Trash":
      return `Trash ${String(action.target.count)} card(s)`;
    case "Return":
      return `Return ${String(action.target.count)} to ${action.to}`;
    case "ModifyDP":
      return `Modify DP by ${action.amount}`;
    case "SetBaseDP":
      return `Set base DP to ${action.value}`;
    case "PlayWithoutCost":
      return `Play ${describePlayCost(action.payCost, action.reduceCostBy)}`;
    case "UseOptionWithoutCost":
      return `Use an Option ${describePlayCost(action.payCost, action.reduceCostBy)}`;
    case "PlayToken":
      return describePlayToken(action);
    case "MovePermanent":
      return `Move to the ${action.direction === "toBreeding" ? "breeding" : "battle"} area`;
    case "Restrict":
      return describeRestriction(action.restriction);
    case "PlaceUnder":
      return `Place ${action.target.upTo ? "up to " : ""}${String(action.target.count)} card(s) under`;
    case "RevealAdd":
      return `Reveal top ${action.revealCount} and add`;
    case "GainMemory":
      return action.amount < 0 ? `Lose ${-action.amount} memory` : `Gain ${action.amount} memory`;
    case "SetMemory":
      return `Set memory to ${action.value}`;
    case "Suspend":
      return `Suspend ${String(action.target.count)} target(s)`;
    case "Unsuspend":
      return `Unsuspend ${String(action.target.count)} target(s)`;
    case "GainKeyword":
      return `Gain ${action.keyword?.raw ?? action.keyword?.keyword ?? "keyword"}`;
    case "TrashTopDeck":
      return `Trash ${action.upTo ? "up to " : ""}${action.amount} card(s) from the top of the deck`;
    case "Hatch":
      return "Hatch a Digi-Egg";
    case "Search":
      return "Search your deck";
    case "Digivolve":
      return "Digivolve";
    case "DnaDigivolve":
      return "DNA digivolve";
    case "DeDigivolve":
      return "De-Digivolve";
    case "CostGatedBlock":
      return `By paying: ${describeCost(action.cost)} → ${action.actions.map(describeAction).join(", ")}`;
    case "SecurityManipulation":
      return describeSecurityManipulation(action);
    default:
      return action.kind;
  }
}

function describeSecurityManipulation(action: Extract<Action, { kind: "SecurityManipulation" }>): string {
  const amount = action.amount ?? 1;
  const whose = action.controller === "opponent" ? "opponent's" : "your";
  switch (action.op) {
    case "addTop":
    case "addBottom":
    case "addTopOrBottom":
      return action.controller === "opponent"
        ? `Add ${amount} card(s) to the opponent's security`
        : `＜Recovery +${amount}＞`;
    case "trashTop":
      return `Trash ${action.upTo ? "up to " : ""}${amount} of ${whose} top security card(s)`;
    case "revealTop":
    case "revealBottom":
      return `Reveal ${whose} ${action.op === "revealTop" ? "top" : "bottom"} security card`;
    case "flipUp":
    case "flipFaceUp":
      return `Flip ${whose} security card face up`;
    case "moveTopToBottom":
      return `Move ${whose} top security card to the bottom`;
    case "placeAsSecurity":
      return `Place ${amount} card(s) as ${whose} security card(s)`;
    default:
      return action.kind;
  }
}

export function describeEffect(effect: CardEffect): string {
  if (effect.description?.trim()) return effect.description.trim();
  const kw = effect.keywords?.map((k) => k.keyword).join(", ");
  const acts = (effect.actions ?? []).map((action) => describeAction(action)).join(", ");
  const timing = PRINTED_TIMING_LABELS[effect.trigger] ?? effect.trigger;
  return `[${timing}]${kw ? ` ＜${kw}＞` : ""}${acts ? ` ${acts}` : ""}`;
}
