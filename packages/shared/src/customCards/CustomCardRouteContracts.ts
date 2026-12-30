import type {
  CreateCustomBuildRequest,
  CreateCustomBuildResponse,
  CustomBuildResponse,
} from "#shared/customCards/CustomBuildContracts";
import type { customCardRoutes } from "#shared/customCards/customCardRoutes";
import type {
  CustomDeck,
  CustomDeckContents,
  CustomDecksResponse,
  CustomShowcaseDeck,
  PutCustomDeckRequest,
} from "#shared/customCards/CustomDeckContracts";
import type { CustomKeywordContents } from "#shared/customCards/CustomKeywordContracts";
import type {
  CreateCustomReportRequest,
  CustomListingRequestsResponse,
  CustomReportsResponse,
  DecideCustomListingRequest,
  ResolveCustomReportsRequest,
} from "#shared/customCards/CustomModerationContracts";
import type {
  CustomScriptSuggestion,
  SuggestCustomScriptRequest,
} from "#shared/customCards/CustomScriptSuggestionContracts";
import type {
  CreateCustomSetCardsRequest,
  CreateCustomSetRequest,
  CustomCardsConfiguration,
  CustomImageUploadResponse,
  CustomListing,
  CustomQueueWaitingResponse,
  CustomSetCard,
  PutCustomCardRequest,
  CustomSetLibraryResponse,
  CustomSetPage,
  LibraryCustomSet,
  ListedCustomSetsQuery,
  ListedCustomSetsResponse,
  OwnCustomSet,
  OwnCustomSetsResponse,
  UpdateCustomSetRequest,
  UpdateCustomSetResponse,
  DeleteCustomCardRequest,
} from "#shared/customCards/CustomSetContracts";

type RouteContract = { query?: object; request: unknown; response: unknown };
type RouteContracts<Contracts extends Record<keyof typeof customCardRoutes, RouteContract>> = Contracts;

export type CustomCardRouteContracts = RouteContracts<{
  listMySets: { request: null; response: OwnCustomSetsResponse };
  createSet: { request: CreateCustomSetRequest; response: OwnCustomSet };
  listLibrary: { request: null; response: CustomSetLibraryResponse };
  addToLibrary: { request: null; response: LibraryCustomSet };
  removeFromLibrary: { request: null; response: null };
  getMySet: { request: null; response: OwnCustomSet };
  updateSet: { request: UpdateCustomSetRequest; response: UpdateCustomSetResponse };
  deleteSet: { request: null; response: null };
  copySet: { request: null; response: OwnCustomSet };
  createCards: { request: CreateCustomSetCardsRequest; response: OwnCustomSet };
  putCard: { request: PutCustomCardRequest; response: CustomSetCard };
  deleteCard: { request: DeleteCustomCardRequest; response: null };
  suggestScript: { request: SuggestCustomScriptRequest; response: CustomScriptSuggestion };
  uploadImage: { request: Uint8Array; response: CustomImageUploadResponse };
  putShowcaseDeck: { request: CustomDeckContents; response: CustomShowcaseDeck };
  deleteShowcaseDeck: { request: null; response: null };
  putKeyword: { request: CustomKeywordContents; response: OwnCustomSet };
  deleteKeyword: { request: null; response: OwnCustomSet };
  createBuild: { request: CreateCustomBuildRequest; response: CreateCustomBuildResponse };
  requestListing: { request: null; response: CustomListing };
  withdrawListing: { request: null; response: CustomListing };
  listMyDecks: { request: null; response: CustomDecksResponse };
  putDeck: { request: PutCustomDeckRequest; response: CustomDeck };
  deleteDeck: { request: null; response: null };
  listListedSets: { query: ListedCustomSetsQuery; request: null; response: ListedCustomSetsResponse };
  getConfiguration: { request: null; response: CustomCardsConfiguration };
  getQueueWaiting: { request: null; response: CustomQueueWaitingResponse };
  getImage: { request: null; response: Uint8Array };
  getSetPage: { request: null; response: CustomSetPage };
  getBuild: { request: null; response: CustomBuildResponse };
  reportSet: { request: CreateCustomReportRequest; response: null };
  listListingRequests: { request: null; response: CustomListingRequestsResponse };
  decideListing: { request: DecideCustomListingRequest; response: null };
  listReports: { request: null; response: CustomReportsResponse };
  resolveReports: { request: ResolveCustomReportsRequest; response: null };
}>;
