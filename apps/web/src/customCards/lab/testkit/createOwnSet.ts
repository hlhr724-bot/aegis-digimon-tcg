import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import { CustomListingStatus } from "@aegis/shared/customCards/CustomListingStatus";
import type { CustomSetCard, OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { createBuildSummary } from "@/customCards/lab/testkit/createBuildSummary";
import { createSetSummary } from "@/customCards/lab/testkit/createSetSummary";

const EDITED_AT = Date.UTC(2026, 11, 27);

function createSetCard(cardNumber: number, name: string): CustomSetCard {
  return {
    cardNumber,
    facts: {
      name,
      kind: CardKind.Digimon,
      colors: [CardColor.Blue],
      level: 4,
      playCost: 5,
      dp: 5_000,
      evoCosts: [],
      attributes: [],
      types: [],
      effectText: "[On Play] Draw 1.",
    },
    artMode: CustomCardArtMode.NONE.value,
    artImageHash: null,
    faceImageHash: "a".repeat(64),
    script: null,
    scriptProblems: [],
    updatedAt: EDITED_AT,
  };
}

export function createOwnSet(overrides: Partial<OwnCustomSet> = {}): OwnCustomSet {
  const cards = overrides.cards ?? [createSetCard(1, "Blipmon"), createSetCard(2, "Buoymon")];
  return {
    ...createSetSummary(),
    visibility: CustomSetVisibility.UNLISTED.value,
    listing: { status: CustomListingStatus.NONE.value, note: null },
    moderation: { state: CustomSetModerationState.OK.value, note: null },
    allowsCopies: false,
    cardCount: cards.length,
    updatedAt: EDITED_AT,
    showcaseDecks: [],
    keywords: [],
    builds: [createBuildSummary()],
    publishBlockers: [],
    ...overrides,
    cards,
  };
}
