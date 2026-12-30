import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomListingDecision } from "@aegis/shared/customCards/CustomListingDecision";
import type { CustomReportsRevision } from "@aegis/shared/customCards/CustomModerationContracts";
import { CustomReportResolution } from "@aegis/shared/customCards/CustomReportResolution";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { isCustomBuildNumber } from "@aegis/shared/customCards/isCustomBuildNumber";
import type { AccountStore } from "#api/accounts/AccountStore";
import type { CustomCardRouter } from "#api/customCards/createCustomCardRouter";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { CustomModerationStore } from "#api/customCards/CustomModerationStore";
import { getCustomSetIdParameter } from "#api/customCards/getCustomSetIdParameter";
import { parseCustomChoice } from "#api/customCards/parseCustomChoice";
import { parseCustomRequestBody } from "#api/customCards/parseCustomRequestBody";
import { parseCustomRevision } from "#api/customCards/parseCustomRevision";
import { parseCustomText } from "#api/customCards/parseCustomText";

type Params = { router: CustomCardRouter; accounts: AccountStore };

export function installStaffCustomSetRoutes({ router, accounts }: Params): void {
  const { installStaffRoute } = router;
  const moderation = new CustomModerationStore(accounts);

  installStaffRoute({
    name: "listListingRequests",
    handler: async () => ({ requests: await moderation.listListingRequests() }),
  });
  installStaffRoute({
    name: "decideListing",
    handler: async ({ req }) => {
      const { decision, expectedBuild, note } = parseCustomRequestBody(req.body);
      if (!isCustomBuildNumber(expectedBuild)) {
        throw new CustomCardsFailure(CustomCardsError.INVALID_REQUEST.value);
      }
      await moderation.decideListing({
        setId: getCustomSetIdParameter(req),
        input: {
          decision: parseCustomChoice({ value: decision, entries: CustomListingDecision }),
          expectedBuild,
          ...parseNote(note),
        },
      });
      return null;
    },
  });
  installStaffRoute({ name: "listReports", handler: async () => ({ sets: await moderation.listReports() }) });
  installStaffRoute({
    name: "resolveReports",
    handler: async ({ req, viewer }) => {
      const { resolution, expected, note } = parseCustomRequestBody(req.body);
      await moderation.resolveReports({
        staffAccountId: viewer.id,
        setId: getCustomSetIdParameter(req),
        input: {
          resolution: parseCustomChoice({ value: resolution, entries: CustomReportResolution }),
          expected: parseReportsRevision(expected),
          ...parseNote(note),
        },
      });
      return null;
    },
  });
}

function parseReportsRevision(value: unknown): CustomReportsRevision {
  const { moderationState, latestReportAt } = parseCustomRequestBody(value);
  return {
    moderationState: parseCustomChoice({ value: moderationState, entries: CustomSetModerationState }),
    latestReportAt: latestReportAt === null ? null : parseCustomRevision(latestReportAt),
  };
}

function parseNote(value: unknown): { note?: string } {
  const note = value === undefined ? "" : parseCustomText({ value, maxLength: customCardLimits.staffNoteMaxLength });
  return note === "" ? {} : { note };
}
