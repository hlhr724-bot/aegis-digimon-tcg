import type { Request } from "express";
import type { CreateCustomBuildRequest } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import { CustomCardArtMode } from "@aegis/shared/customCards/CustomCardArtMode";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CustomKeywordContents } from "@aegis/shared/customCards/CustomKeywordContracts";
import type { SuggestCustomScriptRequest } from "@aegis/shared/customCards/CustomScriptSuggestionContracts";
import type {
  CreateCustomSetRequest,
  PutCustomCardRequest,
  UpdateCustomSetRequest,
} from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { CustomTextSection } from "@aegis/shared/customCards/CustomTextSection";
import { getCustomScriptRules } from "@aegis/shared/customCards/getCustomScriptRules";
import { isCustomCardNumber } from "@aegis/shared/customCards/isCustomCardNumber";
import { isCustomImageHash } from "@aegis/shared/customCards/isCustomImageHash";
import { isCustomSetCode } from "@aegis/shared/customCards/isCustomSetCode";
import { customScriptLimits } from "@aegis/shared/customCards/script/customScriptLimits";
import type { AccountStore } from "#api/accounts/AccountStore";
import { copyCustomSet } from "#api/customCards/copyCustomSet";
import type { CustomCardRouter } from "#api/customCards/createCustomCardRouter";
import { CustomBuildStore } from "#api/customCards/CustomBuildStore";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { CustomDeckStore } from "#api/customCards/CustomDeckStore";
import { CustomImageStore } from "#api/customCards/CustomImageStore";
import { CustomLibraryStore } from "#api/customCards/CustomLibraryStore";
import { CustomSetStore } from "#api/customCards/CustomSetStore";
import { getCustomDeckIdParameter } from "#api/customCards/getCustomDeckIdParameter";
import { getCustomKeywordIdParameter } from "#api/customCards/getCustomKeywordIdParameter";
import { getCustomSetIdParameter } from "#api/customCards/getCustomSetIdParameter";
import { parseCustomChoice } from "#api/customCards/parseCustomChoice";
import { parseCustomDeckContents } from "#api/customCards/parseCustomDeckContents";
import { parseCustomRequestBody } from "#api/customCards/parseCustomRequestBody";
import { parseCustomRevision } from "#api/customCards/parseCustomRevision";
import { parseCustomText } from "#api/customCards/parseCustomText";
import { readCustomImageBody } from "#api/customCards/readCustomImageBody";
import { readCustomSetCards } from "#api/customCards/readCustomSetCards";
import { requireOwnCustomSet } from "#api/customCards/requireOwnCustomSet";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";
import { suggestScript } from "#api/customCards/suggestion/suggestScript";
import { tokenBucketLimiter } from "#api/http/rateLimit";

type Params = { router: CustomCardRouter; accounts: AccountStore };

export function installOwnCustomSetRoutes({ router, accounts }: Params): void {
  const { installAccountRoute } = router;
  const sets = new CustomSetStore(accounts);
  const images = new CustomImageStore(accounts);
  const builds = new CustomBuildStore(accounts);
  const library = new CustomLibraryStore(accounts);
  const decks = new CustomDeckStore(accounts);
  const limitWrite = tokenBucketLimiter({ capacity: 120, refillMs: 500 });
  const limitImage = tokenBucketLimiter({ capacity: 300, refillMs: 2_000 });
  const limitCreateSet = tokenBucketLimiter({ capacity: 10, refillMs: 60_000 });
  const limitCreateCards = tokenBucketLimiter({ capacity: 10, refillMs: 15_000 });
  const limitSuggestion = tokenBucketLimiter({ capacity: 30, refillMs: 1_000 });
  const limitBuild = tokenBucketLimiter({ capacity: 10, refillMs: 15_000 });

  installAccountRoute({
    name: "listMySets",
    handler: async ({ viewer }) => ({ sets: await sets.list(viewer.id) }),
  });
  installAccountRoute({
    name: "createSet",
    limiter: limitCreateSet,
    handler: ({ req, viewer }) => sets.create({ accountId: viewer.id, input: parseCreateSet(req.body) }),
  });
  installAccountRoute({
    name: "copySet",
    limiter: limitCreateSet,
    handler: ({ req, viewer }) =>
      copyCustomSet({ accounts, accountId: viewer.id, setId: getCustomSetIdParameter(req) }),
  });
  installAccountRoute({
    name: "listLibrary",
    handler: async ({ viewer }) => ({ sets: await library.list(viewer.id) }),
  });
  installAccountRoute({
    name: "addToLibrary",
    limiter: limitWrite,
    handler: ({ req, viewer }) => library.add({ accountId: viewer.id, setId: getCustomSetIdParameter(req) }),
  });
  installAccountRoute({
    name: "removeFromLibrary",
    limiter: limitWrite,
    handler: async ({ req, viewer }) => {
      await library.remove({ accountId: viewer.id, setId: getCustomSetIdParameter(req) });
      return null;
    },
  });
  installAccountRoute({
    name: "getMySet",
    handler: ({ req, viewer }) => sets.get({ accountId: viewer.id, setId: getCustomSetIdParameter(req) }),
  });
  installAccountRoute({
    name: "updateSet",
    limiter: limitWrite,
    handler: ({ req, viewer }) =>
      sets.update({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        input: parseUpdateSet(req.body),
      }),
  });
  installAccountRoute({
    name: "deleteSet",
    limiter: limitWrite,
    handler: async ({ req, viewer }) => {
      await sets.delete({ accountId: viewer.id, setId: getCustomSetIdParameter(req) });
      return null;
    },
  });
  installAccountRoute({
    name: "createCards",
    limiter: limitCreateCards,
    handler: ({ req, viewer }) =>
      sets.createCards({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        cards: parseCreateCards(req.body),
      }),
  });
  installAccountRoute({
    name: "putCard",
    limiter: limitWrite,
    handler: ({ req, viewer }) =>
      sets.putCard({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        cardNumber: getCardNumberParameter(req),
        input: parseCard(req.body),
      }),
  });
  installAccountRoute({
    name: "deleteCard",
    limiter: limitWrite,
    handler: async ({ req, viewer }) => {
      await sets.deleteCard({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        cardNumber: getCardNumberParameter(req),
        expectedUpdatedAt: parseCustomRevision(parseCustomRequestBody(req.body).expectedUpdatedAt),
      });
      return null;
    },
  });
  installAccountRoute({
    name: "suggestScript",
    limiter: limitSuggestion,
    handler: async ({ req, viewer }) => {
      const setId = getCustomSetIdParameter(req);
      const { keywords } = await requireOwnCustomSet({ database: accounts.pool, accountId: viewer.id, setId });
      const request = parseSuggestScript(req.body);
      if (request.isKeywordBody) {
        return suggestScript({ index: await getSuggestionIndex(), request, rules: { isKeywordBody: true } });
      }
      const cards = await readCustomSetCards({ database: accounts.pool, setId });
      return suggestScript({
        index: await getSuggestionIndex(),
        request,
        rules: getCustomScriptRules({ keywords, cards }),
      });
    },
  });
  installAccountRoute({
    name: "uploadImage",
    limiter: limitImage,
    handler: async ({ req, res, viewer }) => {
      await images.requireSet({ accountId: viewer.id, setId: getCustomSetIdParameter(req) });
      const bytes = await readCustomImageBody({ req, res });
      return { hash: await images.save({ accountId: viewer.id, bytes }) };
    },
  });
  installAccountRoute({
    name: "putShowcaseDeck",
    limiter: limitWrite,
    handler: ({ req, viewer }) =>
      sets.putShowcaseDeck({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        deckId: getCustomDeckIdParameter(req),
        input: parseCustomDeckContents(parseCustomRequestBody(req.body)),
      }),
  });
  installAccountRoute({
    name: "deleteShowcaseDeck",
    limiter: limitWrite,
    handler: async ({ req, viewer }) => {
      await sets.deleteShowcaseDeck({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        deckId: getCustomDeckIdParameter(req),
      });
      return null;
    },
  });
  installAccountRoute({
    name: "putKeyword",
    limiter: limitWrite,
    handler: ({ req, viewer }) =>
      sets.putKeyword({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        keywordId: getCustomKeywordIdParameter(req),
        input: parseKeyword(req.body),
      }),
  });
  installAccountRoute({
    name: "deleteKeyword",
    limiter: limitWrite,
    handler: ({ req, viewer }) =>
      sets.deleteKeyword({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        keywordId: getCustomKeywordIdParameter(req),
      }),
  });
  installAccountRoute({
    name: "createBuild",
    limiter: limitBuild,
    handler: ({ req, viewer }) =>
      builds.create({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        request: parseCreateBuild(req.body),
      }),
  });
  installAccountRoute({
    name: "requestListing",
    limiter: limitWrite,
    handler: ({ req, viewer }) => sets.requestListing({ accountId: viewer.id, setId: getCustomSetIdParameter(req) }),
  });
  installAccountRoute({
    name: "withdrawListing",
    limiter: limitWrite,
    handler: ({ req, viewer }) => sets.withdrawListing({ accountId: viewer.id, setId: getCustomSetIdParameter(req) }),
  });
  installAccountRoute({
    name: "listMyDecks",
    handler: async ({ viewer }) => ({ decks: await decks.list(viewer.id) }),
  });
  installAccountRoute({
    name: "putDeck",
    limiter: limitWrite,
    handler: ({ req, viewer }) => {
      const body = parseCustomRequestBody(req.body);
      const setId = getCustomSetIdParameter({ params: { setId: String(body.setId) } });
      return decks.put({
        accountId: viewer.id,
        deckId: getCustomDeckIdParameter(req),
        input: { setId, ...parseCustomDeckContents(body) },
      });
    },
  });
  installAccountRoute({
    name: "deleteDeck",
    limiter: limitWrite,
    handler: async ({ req, viewer }) => {
      await decks.delete({ accountId: viewer.id, deckId: getCustomDeckIdParameter(req) });
      return null;
    },
  });
}

function getCardNumberParameter({ params }: Pick<Request, "params">): number {
  return parseCardNumber(/^\d{1,3}$/.test(String(params.cardNumber)) ? Number(params.cardNumber) : undefined);
}

function parseCardNumber(value: unknown): number {
  if (!isCustomCardNumber(value)) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return value;
}

function parseCreateSet(body: unknown): CreateCustomSetRequest {
  const { setCode, name, description } = parseCustomRequestBody(body);
  return {
    setCode: parseSetCode(setCode),
    name: parseSetName(name),
    description: parseSetDescription(description),
  };
}

function parseUpdateSet(body: unknown): UpdateCustomSetRequest {
  const { expectedDetails, setCode, name, description, coverImageHash, iconImageHash, visibility, allowsCopies } =
    parseCustomRequestBody(body);
  const { DRAFT, UNLISTED } = CustomSetVisibility;
  if (allowsCopies !== undefined && typeof allowsCopies !== "boolean") {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return {
    ...(expectedDetails !== undefined && { expectedDetails: parseCreateSet(expectedDetails) }),
    ...(setCode !== undefined && { setCode: parseSetCode(setCode) }),
    ...(name !== undefined && { name: parseSetName(name) }),
    ...(description !== undefined && { description: parseSetDescription(description) }),
    ...(coverImageHash !== undefined && { coverImageHash: parseImageHash(coverImageHash) }),
    ...(iconImageHash !== undefined && { iconImageHash: parseImageHash(iconImageHash) }),
    ...(visibility !== undefined && {
      visibility: parseCustomChoice({ value: visibility, entries: { DRAFT, UNLISTED } }),
    }),
    ...(allowsCopies !== undefined && { allowsCopies }),
  };
}

function parseSetCode(value: unknown): string {
  if (!isCustomSetCode(value)) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return value;
}

function parseSetName(value: unknown): string {
  return parseCustomText({ value, maxLength: customCardLimits.setNameMaxLength, isRequired: true });
}

function parseSetDescription(value: unknown): string {
  return parseCustomText({ value, maxLength: customCardLimits.setDescriptionMaxLength });
}

function parseImageHash(value: unknown): string | null {
  if (value !== null && !isCustomImageHash(value)) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return value;
}

function parseCreateCards(body: unknown): unknown[] {
  const { cards } = parseCustomRequestBody(body);
  if (!Array.isArray(cards) || cards.length === 0) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return cards;
}

function parseCard(body: unknown): PutCustomCardRequest {
  const {
    facts,
    artMode,
    artImageHash,
    faceImageHash,
    script,
    expectedUpdatedAt,
    expectedSetCode,
    previousCardNumber,
  } = parseCustomRequestBody(body);
  return {
    expectedUpdatedAt: expectedUpdatedAt == null ? expectedUpdatedAt : parseCustomRevision(expectedUpdatedAt),
    expectedSetCode: expectedSetCode === undefined ? undefined : parseSetCode(expectedSetCode),
    previousCardNumber: previousCardNumber === undefined ? undefined : parseCardNumber(previousCardNumber),
    facts: facts as CustomCardFacts,
    artMode: parseCustomChoice({ value: artMode, entries: CustomCardArtMode }),
    artImageHash: parseImageHash(artImageHash),
    faceImageHash: parseImageHash(faceImageHash),
    script: parseScript(script),
  };
}

function parseKeyword(body: unknown): CustomKeywordContents {
  const { name, reminder, script } = parseCustomRequestBody(body);
  return {
    name: parseCustomText({ value: name, maxLength: customCardLimits.keywordNameMaxLength, isRequired: true }),
    reminder: parseCustomText({
      value: reminder,
      maxLength: customCardLimits.keywordReminderMaxLength,
      isRequired: true,
    }),
    script: parseScript(script),
  };
}

function parseScript(value: unknown): string | null {
  if (value === null) {
    return null;
  }
  if (typeof value !== "string" || value.includes("\0")) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  if (value.length > customScriptLimits.textMaxLength) {
    throw new CustomCardsFailure(CustomCardsError.SCRIPT_TOO_LARGE.value);
  }
  return value.trim() === "" ? null : value;
}

function parseSuggestScript(body: unknown): SuggestCustomScriptRequest {
  const fields = parseCustomRequestBody(body);
  const request: SuggestCustomScriptRequest = fields.isKeywordBody === true ? { isKeywordBody: true } : {};
  for (const { textKey } of Object.values(CustomTextSection)) {
    const value = fields[textKey];
    if (value !== undefined) {
      request[textKey] = parseCustomText({ value, maxLength: customCardLimits.cardTextMaxLength });
    }
  }
  return request;
}

function parseCreateBuild(body: unknown): CreateCustomBuildRequest {
  const fields = parseCustomRequestBody(body);
  const kind = parseCustomChoice({ value: fields.kind, entries: CustomBuildKind });
  const notes = parseCustomText({ value: fields.notes, maxLength: customCardLimits.buildNotesMaxLength });
  return kind === CustomBuildKind.PUBLISHED.value
    ? { kind, notes, expectedUpdatedAt: parseCustomRevision(fields.expectedUpdatedAt) }
    : { kind, notes };
}
