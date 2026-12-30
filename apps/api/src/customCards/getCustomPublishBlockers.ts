import type { CustomPublishBlocker } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardDefinition } from "@aegis/shared/customCards/CustomCardDefinition";
import type { CustomShowcaseDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { CustomPublishBlockerCode } from "@aegis/shared/customCards/CustomPublishBlockerCode";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { getCustomDeckStatus } from "@aegis/shared/customCards/getCustomDeckStatus";
import { registerCustomCardDefinitions } from "@aegis/shared/customCards/registerCustomCardDefinitions";
import { releaseCustomCardDefinitions } from "@aegis/shared/customCards/releaseCustomCardDefinitions";
import { resolveCustomDeck } from "@aegis/shared/customCards/resolveCustomDeck";
import { buildCustomCardDefinitions } from "@aegis/shared/customCards/buildCustomCardDefinitions";
import { getNextCustomBuild } from "#api/customCards/getNextCustomBuild";

type DraftSet = Omit<OwnCustomSet, "publishBlockers" | "keywords">;

export function getCustomPublishBlockers(set: DraftSet): CustomPublishBlocker[] {
  const blockers: CustomPublishBlocker[] = [];
  if (set.moderation.state === CustomSetModerationState.BLOCKED.value) {
    blockers.push({ code: CustomPublishBlockerCode.SET_BLOCKED.value });
  }
  if (set.cards.length === 0) {
    blockers.push({ code: CustomPublishBlockerCode.NO_CARDS.value });
  }
  for (const { cardNumber, faceImageHash, artMode, artImageHash, scriptProblems } of set.cards) {
    if (faceImageHash === null) {
      blockers.push({ code: CustomPublishBlockerCode.FACE_MISSING.value, cardNumber });
    }
    if (artMode !== CustomCardArtMode.NONE.value && artImageHash === null) {
      blockers.push({ code: CustomPublishBlockerCode.ART_MISSING.value, cardNumber });
    }
    if (scriptProblems.length > 0) {
      blockers.push({ code: CustomPublishBlockerCode.SCRIPT_INVALID.value, cardNumber });
    }
  }
  for (const { deckId } of findUnplayableShowcaseDecks(set)) {
    blockers.push({ code: CustomPublishBlockerCode.SHOWCASE_DECK_INVALID.value, deckId });
  }
  return blockers;
}

function findUnplayableShowcaseDecks(set: DraftSet): CustomShowcaseDeck[] {
  if (set.showcaseDecks.length === 0) {
    return [];
  }
  const customBuild = { setId: set.setId, build: getNextCustomBuild(set) };
  const definitions: CustomCardDefinition[] = buildCustomCardDefinitions({ ...set, customBuild });
  const cardNumbers = new Set(set.cards.map(({ cardNumber }) => cardNumber));
  registerCustomCardDefinitions(definitions);
  try {
    return set.showcaseDecks.filter((deck) => {
      const resolved = resolveCustomDeck({ deck, customBuild, cardNumbers });
      return getCustomDeckStatus({ deck: resolved, customBuild }).playModes.length === 0;
    });
  } finally {
    releaseCustomCardDefinitions(definitions.map(({ cardId }) => cardId));
  }
}
