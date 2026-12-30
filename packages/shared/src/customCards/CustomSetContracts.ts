import type { CustomBuildSummary, CustomPublishBlocker } from "#shared/customCards/CustomBuildContracts";
import type { CustomCardArtMode } from "#shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "#shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "#shared/customCards/CustomCardFactsProblem";
import type { CustomCardLimits } from "#shared/customCards/customCardLimits";
import type { CustomCardsAudience } from "#shared/customCards/CustomCardsAudience";
import type { CustomCardScriptProblem } from "#shared/customCards/CustomCardScriptProblem";
import type { CustomCardsError } from "#shared/customCards/CustomCardsError";
import type { CustomShowcaseDeck } from "#shared/customCards/CustomDeckContracts";
import type { CustomKeyword } from "#shared/customCards/CustomKeywordContracts";
import type { CustomListingStatus } from "#shared/customCards/CustomListingStatus";
import type { CustomSetModerationState } from "#shared/customCards/CustomSetModerationState";
import type { CustomSetSort } from "#shared/customCards/CustomSetSort";
import type { CustomSetVisibility } from "#shared/customCards/CustomSetVisibility";
import type { CardColor } from "#shared/schema/enums";

interface CustomSetProfile {
  setId: string;
  setCode: string;
  name: string;
  description: string;
  authorName: string;
  coverImageHash: string | null;
  iconImageHash: string | null;
  colors: CardColor[];
  lastPlayedAt: number | null;
}

export interface CustomSetSummary extends CustomSetProfile {
  latestBuild: CustomBuildSummary;
}

export interface CustomListing {
  status: CustomListingStatus;
  note: string | null;
}

export interface OwnCustomSetSummary extends CustomSetProfile {
  latestBuild: CustomBuildSummary | null;
  visibility: CustomSetVisibility;
  listing: CustomListing;
  moderation: { state: CustomSetModerationState; note: string | null };
  allowsCopies: boolean;
  cardCount: number;
  retiredCardNumbers?: number[];
  updatedAt: number;
}

export interface CustomSetCardInput {
  facts: CustomCardFacts;
  artMode: CustomCardArtMode;
  artImageHash: string | null;
  faceImageHash: string | null;
  script: string | null;
}

export interface PutCustomCardRequest extends CustomSetCardInput {
  expectedUpdatedAt?: number | null;
  expectedSetCode?: string;
  previousCardNumber?: number;
}

export interface DeleteCustomCardRequest {
  expectedUpdatedAt: number;
}

export interface CreateCustomSetCardsRequest {
  cards: CustomCardFacts[];
}

export interface CustomSetCard extends CustomSetCardInput {
  cardNumber: number;
  scriptProblems: CustomCardScriptProblem[];
  updatedAt: number;
}

export interface OwnCustomSet extends OwnCustomSetSummary {
  cards: CustomSetCard[];
  showcaseDecks: CustomShowcaseDeck[];
  keywords: CustomKeyword[];
  builds: CustomBuildSummary[];
  publishBlockers: CustomPublishBlocker[];
}

export interface UpdateCustomSetResponse extends OwnCustomSet {
  invalidatedFaces?: Pick<CustomSetCard, "cardNumber" | "faceImageHash" | "updatedAt">[];
}

export interface CustomSetPage extends CustomSetSummary {
  visibility: CustomSetVisibility;
  isOwner: boolean;
  canCopy: boolean;
  libraryBuild: number | null;
  builds: CustomBuildSummary[];
}

export interface LibraryCustomSet {
  set: CustomSetSummary;
  addedBuild: CustomBuildSummary;
  addedAt: number;
}

export interface OwnCustomSetsResponse {
  sets: OwnCustomSetSummary[];
}

export interface CreateCustomSetRequest {
  setCode: string;
  name: string;
  description: string;
}

export interface UpdateCustomSetRequest {
  expectedDetails?: CreateCustomSetRequest;
  setCode?: string;
  name?: string;
  description?: string;
  coverImageHash?: string | null;
  iconImageHash?: string | null;
  allowsCopies?: boolean;
  visibility?: Exclude<CustomSetVisibility, typeof CustomSetVisibility.LISTED.value>;
}

export interface CustomImageUploadResponse {
  hash: string;
}

export interface CustomSetLibraryResponse {
  sets: LibraryCustomSet[];
}

export interface ListedCustomSetsQuery {
  search?: string;
  sort?: CustomSetSort;
  page?: number;
}

export interface ListedCustomSetsResponse {
  sets: CustomSetSummary[];
  hasMore: boolean;
}

export interface CustomQueueWaitingResponse {
  anyWaitingCount: number;
  sets: { setId: string; build: number; waitingCount: number }[];
}

export interface CustomCardsConfiguration {
  audience: CustomCardsAudience;
  canUse: boolean;
  limits: CustomCardLimits;
}

export interface CustomCardsErrorResponse {
  error: CustomCardsError;
  problems?: CustomCardFactsProblem[];
  freeCardSlots?: number;
}
