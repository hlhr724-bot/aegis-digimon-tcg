import { buildCustomCardPath } from "@aegis/shared/customCards/buildCustomCardPath";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomCardRouteContracts } from "@aegis/shared/customCards/CustomCardRouteContracts";
import { customCardRoutes } from "@aegis/shared/customCards/customCardRoutes";
import type { CustomCardsErrorResponse, ListedCustomSetsQuery } from "@aegis/shared/customCards/CustomSetContracts";
import { accountApi } from "@/account/client";
import { CustomCardsApiError } from "@/customCards/api/CustomCardsApiError";

type RouteName = keyof CustomCardRouteContracts;
type RouteRequest<Name extends RouteName> = CustomCardRouteContracts[Name]["request"];
type RouteResponse<Name extends RouteName> = CustomCardRouteContracts[Name]["response"];

type SetParams = { setId: string };
type CardParams = SetParams & { cardNumber: number };
type DeckParams = { deckId: string };
type KeywordParams = SetParams & { keywordId: string };
type ShowcaseDeckParams = SetParams & DeckParams;
type WithRequest<Name extends RouteName, Params = object> = Params & { request: RouteRequest<Name> };

type SendParams<Name extends RouteName> = {
  name: Name;
  parameters?: Record<string, string | number>;
  request?: RouteRequest<Name>;
  query?: URLSearchParams;
};

async function send<Name extends RouteName>({
  name,
  parameters = {},
  request,
  query,
}: SendParams<Name>): Promise<RouteResponse<Name>> {
  const { method, path } = customCardRoutes[name];
  const queryText = query?.toString();
  const url = `${accountApi.base}${buildCustomCardPath<string>({ path, parameters })}${queryText ? `?${queryText}` : ""}`;
  const response = await fetch(url, { method, credentials: "include", ...getRequestBody(request) });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as Partial<CustomCardsErrorResponse>;
    throw new CustomCardsApiError({ status: response.status, response: body });
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as RouteResponse<Name>;
}

function getRequestBody(request: unknown): Pick<RequestInit, "headers" | "body"> {
  if (request === undefined || request === null) {
    return {};
  }
  if (request instanceof Uint8Array) {
    return { headers: { "Content-Type": "image/jpeg" }, body: new Uint8Array(request) };
  }
  return { headers: { "Content-Type": "application/json" }, body: JSON.stringify(request) };
}

function getListedSetsQuery({ search, sort, page }: ListedCustomSetsQuery): URLSearchParams {
  const query = new URLSearchParams();
  if (search?.trim()) {
    query.set("search", search.trim());
  }
  if (sort) {
    query.set("sort", sort);
  }
  if (page !== undefined) {
    query.set("page", String(page));
  }
  return query;
}

export const customCardsApi = {
  listMySets: () => send({ name: "listMySets" }),
  createSet: ({ request }: WithRequest<"createSet">) => send({ name: "createSet", request }),
  listLibrary: () => send({ name: "listLibrary" }),
  addToLibrary: ({ setId }: SetParams) => send({ name: "addToLibrary", parameters: { setId } }),
  removeFromLibrary: ({ setId }: SetParams) => send({ name: "removeFromLibrary", parameters: { setId } }),
  getMySet: ({ setId }: SetParams) => send({ name: "getMySet", parameters: { setId } }),
  updateSet: ({ setId, request }: WithRequest<"updateSet", SetParams>) =>
    send({ name: "updateSet", parameters: { setId }, request }),
  deleteSet: ({ setId }: SetParams) => send({ name: "deleteSet", parameters: { setId } }),
  copySet: ({ setId }: SetParams) => send({ name: "copySet", parameters: { setId } }),
  createCards: ({ setId, request }: WithRequest<"createCards", SetParams>) =>
    send({ name: "createCards", parameters: { setId }, request }),
  putCard: ({ setId, cardNumber, request }: WithRequest<"putCard", CardParams>) =>
    send({ name: "putCard", parameters: { setId, cardNumber }, request }),
  deleteCard: ({ setId, cardNumber, request }: WithRequest<"deleteCard", CardParams>) =>
    send({ name: "deleteCard", parameters: { setId, cardNumber }, request }),
  putKeyword: ({ setId, keywordId, request }: WithRequest<"putKeyword", KeywordParams>) =>
    send({ name: "putKeyword", parameters: { setId, keywordId }, request }),
  deleteKeyword: ({ setId, keywordId }: KeywordParams) =>
    send({ name: "deleteKeyword", parameters: { setId, keywordId } }),
  suggestScript: ({ setId, request }: WithRequest<"suggestScript", SetParams>) =>
    send({ name: "suggestScript", parameters: { setId }, request }),
  uploadImage: ({ setId, request }: WithRequest<"uploadImage", SetParams>) =>
    send({ name: "uploadImage", parameters: { setId }, request }),
  putShowcaseDeck: ({ setId, deckId, request }: WithRequest<"putShowcaseDeck", ShowcaseDeckParams>) =>
    send({ name: "putShowcaseDeck", parameters: { setId, deckId }, request }),
  deleteShowcaseDeck: ({ setId, deckId }: ShowcaseDeckParams) =>
    send({ name: "deleteShowcaseDeck", parameters: { setId, deckId } }),
  createBuild: ({ setId, request }: WithRequest<"createBuild", SetParams>) =>
    send({ name: "createBuild", parameters: { setId }, request }),
  requestListing: ({ setId }: SetParams) => send({ name: "requestListing", parameters: { setId } }),
  withdrawListing: ({ setId }: SetParams) => send({ name: "withdrawListing", parameters: { setId } }),
  listMyDecks: () => send({ name: "listMyDecks" }),
  putDeck: ({ deckId, request }: WithRequest<"putDeck", DeckParams>) =>
    send({ name: "putDeck", parameters: { deckId }, request }),
  deleteDeck: ({ deckId }: DeckParams) => send({ name: "deleteDeck", parameters: { deckId } }),
  listListedSets: (query: ListedCustomSetsQuery = {}) =>
    send({ name: "listListedSets", query: getListedSetsQuery(query) }),
  getConfiguration: () => send({ name: "getConfiguration" }),
  getQueueWaiting: () => send({ name: "getQueueWaiting" }),
  getSetPage: ({ setId }: SetParams) => send({ name: "getSetPage", parameters: { setId } }),
  getBuild: ({ setId, build }: CustomBuildReference) => send({ name: "getBuild", parameters: { setId, build } }),
  reportSet: ({ setId, request }: WithRequest<"reportSet", SetParams>) =>
    send({ name: "reportSet", parameters: { setId }, request }),
  listListingRequests: () => send({ name: "listListingRequests" }),
  decideListing: ({ setId, request }: WithRequest<"decideListing", SetParams>) =>
    send({ name: "decideListing", parameters: { setId }, request }),
  listReports: () => send({ name: "listReports" }),
  resolveReports: ({ setId, request }: WithRequest<"resolveReports", SetParams>) =>
    send({ name: "resolveReports", parameters: { setId }, request }),
};
