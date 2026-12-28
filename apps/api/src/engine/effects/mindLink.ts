import { CardKind, isTamer, type CardDefinition } from "@aegis/shared";
import { parseLinkCategories } from "@aegis/shared/cards/parseLinkCategories";
import type { LinkCategory } from "@aegis/shared/cards/parseLinkCategory";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter.js";
import type { CardInstance } from "@aegis/shared/schema/CardInstance.js";
import type { Permanent } from "@aegis/shared/schema/Permanent.js";
import { matchNameOrTrait } from "./interpreter/matching/definition.js";

/**
 * Link target eligibility (KB Q4881): a card may be linked only if it carries the
 * <Link> mechanic. The prerequisite is structured — `CardDefinition.linkRequirement`
 * (e.g. "[Link] [Appmon] trait: Cost 1") — and is NOT mirrored into effectText, so
 * text scanning (textHasKeyword) cannot detect it. The guard reads the structured
 * authoritative semantics here.
 */
export function linkEligible(targetDef: CardDefinition): boolean {
  const req = targetDef.linkRequirement;
  // Mirror the `definitionMatches` hasLinkRequirement gate: a present, non-empty value that is
  // not the `'-'` sentinel. (Export already normalizes `'-'`/empty away, so the sentinel check is
  // defensive; both call sites stay byte-identical.)
  return typeof req === "string" && req.length > 0 && req !== "-";
}

/** The live identity of a Digimon a link card is, or would be, plugged into. */
export interface LinkHost {
  definition: CardDefinition;
  /** Effective names, lowercased. An original-name rewrite replaces the printed name here. */
  names: readonly string[];
  /** Printed traits plus runtime trait grants. */
  traits: readonly string[];
}

/**
 * Whether a link card's printed `<Link>` category ("[Link] [Appmon] trait: Cost 1") admits
 * the host. Unparseable or missing requirements impose no category gate.
 */
export function linkCategoryAllowsHost(host: LinkHost, linkDef: CardDefinition): boolean {
  const req = linkDef.linkRequirement;
  if (typeof req !== "string" || req.length === 0 || req === "-") return true;
  const categories = parseLinkCategories(req);
  return categories === undefined || categories.some((category) => linkCategoryAdmitsHost(host, category));
}

function linkCategoryAdmitsHost(host: LinkHost, parsed: LinkCategory): boolean {
  const { definition } = host;
  if ("minLevel" in parsed) return definition.level !== undefined && definition.level >= parsed.minLevel;

  // The printed definition also carries static (Rule) name aliases, so it answers only
  // while the printed name is still one of the host's effective names.
  const renamedTo = (name: string) => ({ ...definition, cardId: undefined, nameEn: name, nameAliases: undefined });
  const printedNameLive = host.names.some((name) =>
    matchNameOrTrait(renamedTo(name), { tokens: [definition.nameEn], match: "nameExact" }),
  );
  if (printedNameLive && matchNameOrTrait(definition, parsed)) return true;
  if (host.names.some((name) => matchNameOrTrait(renamedTo(name), parsed))) return true;
  if (parsed.match === "name") return false;
  const normalizeTrait = (value: string) => value.toLowerCase().replace(/[\s-]+/g, "");
  const token = normalizeTrait(parsed.tokens[0] ?? "");
  return host.traits.some((trait) =>
    parsed.match === "trait" ? normalizeTrait(trait) === token : normalizeTrait(trait).includes(token),
  );
}

/**
 * Base per-Digimon link limit (documented behavior `Permanent.LinkedMax` seeds `int Max = 1`,
 * documented behavior). Every active `<Link +N>` grant is summed on top of this base.
 */
export const BASE_LINK_MAX = 1;

/** What `linkMax` needs from the engine: the summed `<Link +N>` delta for a permanent. */
export interface LinkMaxDeps {
  linkMaxDelta: (permanentId: string) => number;
}

/**
 * A permanent's EFFECTIVE link limit: the base 1
 * plus the sum of every active `<Link +N>` grant whose continuous entry is keyed to this
 * permanent. A grant keyed
 * to a different permanent does not raise this one's limit. Server-authoritative: the cap
 * is derived here, never supplied by a client.
 */
export function linkMax(permanent: Permanent, deps: LinkMaxDeps): number {
  return BASE_LINK_MAX + deps.linkMaxDelta(permanent.permanentId);
}

/**
 * Dynamic recipient-eligibility for a link (documented behavior `CardSource.CanLinkToTargetPermanent`,
 * documented behavior): a permanent may RECEIVE a link card only when it is a non-token
 * Digimon that is not in the breeding area AND satisfies the link card's structured target
 * condition (`linkRequirement`, re-evaluated against current state, not printed text). The
 * runLink, so this predicate covers the dynamic `linkCondition.digimonCondition` gate.
 * Server-authoritative: an ineligible recipient is excluded from the offered set; a client
 * link intent against it is rejected by exclusion (never trusted — V4/V5).
 */
export function canLinkToTargetPermanent(
  recipient: Permanent,
  filter: Filter,
  matchesFilter: (permanent: Permanent, filter: Filter) => boolean,
  definitionOf: (card: CardInstance) => CardDefinition,
  allowBreedingRecipient = false,
): boolean {
  const def = recipient.topCard ? definitionOf(recipient.topCard) : undefined;
  if (def === undefined) return false;
  if (recipient.inBreeding && !allowBreedingRecipient) return false;
  // CR 4-3-1: a Digi-Egg on the field is a Digimon, so a breeding-area link may take one (KB Q6443).
  const breedingDigiEgg = recipient.inBreeding && def.kinds.includes(CardKind.DigiEgg);
  if (!def.kinds.includes(CardKind.Digimon) && !breedingDigiEgg) return false;
  if (def.isToken) return false;
  return matchesFilter(recipient, filter);
}

/** True when the permanent's digivolution stack contains a face-up Tamer card. */
export function hasTamerInDigivolutionStack(
  permanent: Permanent,
  definitionOf: (card: CardInstance) => CardDefinition,
): boolean {
  for (const card of permanent.stack) {
    if (!card.faceUp) continue;
    if (isTamer(definitionOf(card))) return true;
  }
  return false;
}

/** Mind Link target guard: non-token Digimon with no Tamer in its digivolution cards. */
export function digimonEligibleForMindLink(
  permanent: Permanent,
  filter: Filter,
  matchesFilter: (permanent: Permanent, filter: Filter) => boolean,
  definitionOf: (card: CardInstance) => CardDefinition,
): boolean {
  const def = permanent.topCard ? definitionOf(permanent.topCard) : undefined;
  if (def === undefined || !def.kinds.includes(CardKind.Digimon)) return false;
  if (filter.excludeToken !== false && def.isToken) return false;
  if (hasTamerInDigivolutionStack(permanent, definitionOf)) return false;
  if (filter.digivolutionCards === "none" && permanent.stack.length > 0) return false;
  return matchesFilter(permanent, filter);
}
