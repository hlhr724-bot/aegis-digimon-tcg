import type { Request } from "express";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import type { CreateCustomReportRequest } from "@aegis/shared/customCards/CustomModerationContracts";
import { CustomReportReason } from "@aegis/shared/customCards/CustomReportReason";
import type { CustomQueueWaitingResponse } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetSort } from "@aegis/shared/customCards/CustomSetSort";
import { isCustomBuildNumber } from "@aegis/shared/customCards/isCustomBuildNumber";
import { isCustomCardNumber } from "@aegis/shared/customCards/isCustomCardNumber";
import { isCustomImageHash } from "@aegis/shared/customCards/isCustomImageHash";
import type { AccountStore } from "#api/accounts/AccountStore";
import type { CustomCardRouter } from "#api/customCards/createCustomCardRouter";
import { CustomBuildStore } from "#api/customCards/CustomBuildStore";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { CustomCatalogStore } from "#api/customCards/CustomCatalogStore";
import { CustomImageStore } from "#api/customCards/CustomImageStore";
import { CustomModerationStore } from "#api/customCards/CustomModerationStore";
import { canUseCustomCards } from "#api/customCards/canUseCustomCards";
import { getCustomSetIdParameter } from "#api/customCards/getCustomSetIdParameter";
import { parseCustomChoice } from "#api/customCards/parseCustomChoice";
import { parseCustomRequestBody } from "#api/customCards/parseCustomRequestBody";
import { parseCustomText } from "#api/customCards/parseCustomText";
import { tokenBucketLimiter } from "#api/http/rateLimit";

type Params = {
  router: CustomCardRouter;
  accounts: AccountStore;
  getQueueWaiting: () => Promise<CustomQueueWaitingResponse>;
};

const pageMax = 200;
const searchMaxLength = 100;

export function installPublicCustomSetRoutes({ router, accounts, getQueueWaiting }: Params): void {
  const { installPublicRoute, installAccountRoute } = router;
  const catalog = new CustomCatalogStore(accounts);
  const builds = new CustomBuildStore(accounts);
  const images = new CustomImageStore(accounts);
  const moderation = new CustomModerationStore(accounts);
  const limitReport = tokenBucketLimiter({ capacity: 5, refillMs: 60_000 });

  installPublicRoute({ name: "listListedSets", handler: ({ req }) => catalog.listListed(parseListQuery(req)) });
  installPublicRoute({ name: "getQueueWaiting", handler: getQueueWaiting });
  installPublicRoute({
    name: "getImage",
    handler: async ({ req, res, viewer }) => {
      const { hash } = req.params;
      if (!isCustomImageHash(hash)) {
        throw new CustomCardsFailure(CustomCardsError.IMAGE_NOT_FOUND.value);
      }
      const image = await images.read({ hash, viewer });
      const scope = image.isPublic && canUseCustomCards(undefined) ? "public" : "private";
      res.set({
        "Cache-Control": `${scope}, no-cache, must-revalidate`,
        "Content-Type": image.contentType,
        ETag: `"${hash}"`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": 'inline; filename="custom-card"',
        "X-Content-Type-Options": "nosniff",
      });
      return image.bytes;
    },
  });
  installPublicRoute({
    name: "getSetPage",
    handler: ({ req, viewer }) => catalog.getPage({ setId: getCustomSetIdParameter(req), viewer }),
  });
  installPublicRoute({
    name: "getBuild",
    handler: ({ req, viewer }) => builds.read({ reference: getBuildReference(req), viewer }),
  });
  installAccountRoute({
    name: "reportSet",
    limiter: limitReport,
    handler: async ({ req, viewer }) => {
      await moderation.report({
        accountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        input: parseReport(req.body),
      });
      return null;
    },
  });
}

function getBuildReference(req: Request): CustomBuildReference {
  const build = /^[1-9]\d{0,5}$/.test(String(req.params.build)) ? Number(req.params.build) : undefined;
  if (!isCustomBuildNumber(build)) {
    throw new CustomCardsFailure(CustomCardsError.BUILD_NOT_FOUND.value);
  }
  return { setId: getCustomSetIdParameter(req), build };
}

function parseListQuery({ query }: Request): { search: string; sort: CustomSetSort; page: number } {
  const { search = "", sort = CustomSetSort.NEW.value, page = "1" } = query;
  const pageNumber = Number(page);
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pageMax) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  return {
    search: parseCustomText({ value: search, maxLength: searchMaxLength }),
    sort: parseCustomChoice({ value: sort, entries: CustomSetSort }),
    page: pageNumber,
  };
}

function parseReport(body: unknown): CreateCustomReportRequest {
  const { reason, details, build, cardNumber } = parseCustomRequestBody(body);
  if (!isCustomBuildNumber(build) || (cardNumber !== undefined && !isCustomCardNumber(cardNumber))) {
    throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
  }
  const text =
    details === undefined
      ? ""
      : parseCustomText({ value: details, maxLength: customCardLimits.reportDetailsMaxLength });
  return {
    reason: parseCustomChoice({ value: reason, entries: CustomReportReason }),
    build,
    ...(text !== "" && { details: text }),
    ...(cardNumber !== undefined && { cardNumber }),
  };
}
