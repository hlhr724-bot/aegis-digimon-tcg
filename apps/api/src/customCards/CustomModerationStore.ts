import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomListingDecision } from "@aegis/shared/customCards/CustomListingDecision";
import { CustomListingStatus } from "@aegis/shared/customCards/CustomListingStatus";
import type {
  CreateCustomReportRequest,
  CustomListingRequest,
  CustomReport,
  CustomReportsRevision,
  DecideCustomListingRequest,
  ReportedCustomSet,
  ResolveCustomReportsRequest,
} from "@aegis/shared/customCards/CustomModerationContracts";
import type { CustomReportReason } from "@aegis/shared/customCards/CustomReportReason";
import { CustomReportResolution } from "@aegis/shared/customCards/CustomReportResolution";
import { CustomSetModerationState } from "@aegis/shared/customCards/CustomSetModerationState";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import type { AccountStore } from "#api/accounts/AccountStore";
import type { Queryable } from "#api/db/migrator";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";
import { customSetSharedCondition } from "#api/customCards/customSetSharedCondition";
import { customSetSummarySql } from "#api/customCards/customSetSummarySql";
import { runCustomCardsTransaction } from "#api/customCards/runCustomCardsTransaction";
import { toCustomSetSummary, type CustomSetSummaryRow } from "#api/customCards/toCustomSetSummary";

const queueLimit = 100;

type ReportParams = { accountId: string; setId: string; input: CreateCustomReportRequest };
type ListingParams = { setId: string; input: DecideCustomListingRequest };
type ResolveParams = { staffAccountId: string; setId: string; input: ResolveCustomReportsRequest };
type RevisionParams = { database: Queryable; setId: string; expected: CustomReportsRevision };
type ReportRow = {
  set_id: string;
  reason: CustomReportReason;
  details: string | null;
  build: number;
  card_number: number | null;
  reporter_name: string | null;
  created_at: string;
};

export class CustomModerationStore {
  constructor(private readonly accounts: AccountStore) {}

  async report({ accountId, setId, input }: ReportParams): Promise<void> {
    await runCustomCardsTransaction({
      accounts: this.accounts,
      accountId,
      work: async (database) => {
        const { rows: sets } = await database.query<{ account_id: string }>(
          `SELECT s.account_id FROM custom_sets s WHERE s.id=$3 AND ${customSetSharedCondition.sql} FOR UPDATE`,
          [...customSetSharedCondition.values, setId],
        );
        if (sets[0] === undefined) {
          throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
        }
        if (sets[0].account_id === accountId) {
          throw new CustomCardsFailure(CustomCardsError.OWN_SET.value);
        }
        const { rows: builds } = await database.query<{ payload: string }>(
          "SELECT payload FROM custom_set_builds WHERE set_id=$1 AND build=$2 AND kind=$3",
          [setId, input.build, CustomBuildKind.PUBLISHED.value],
        );
        if (builds[0] === undefined) {
          throw new CustomCardsFailure(CustomCardsError.BUILD_NOT_FOUND.value);
        }
        const { cards } = JSON.parse(builds[0].payload) as CustomBuildPayload;
        const cardNumber = input.cardNumber ?? null;
        if (cardNumber !== null && !cards.some(({ definition }) => definition.custom.cardNumber === cardNumber)) {
          throw new CustomCardsFailure(CustomCardsError.CARD_NOT_FOUND.value);
        }
        const { rows: previous } = await database.query<{ latest: string | null }>(
          "SELECT max(created_at) AS latest FROM custom_set_reports WHERE set_id=$1",
          [setId],
        );
        const createdAt = Math.max(Date.now(), Number(previous[0]?.latest ?? 0) + 1);
        await database.query(
          `DELETE FROM custom_set_reports
           WHERE set_id=$1 AND reporter_account_id=$2 AND COALESCE(card_number, 0)=$3 AND resolved_at IS NULL`,
          [setId, accountId, cardNumber ?? 0],
        );
        await database.query(
          `INSERT INTO custom_set_reports
             (set_id, reporter_account_id, reason, details, build, card_number, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [setId, accountId, input.reason, input.details ?? null, input.build, cardNumber, createdAt],
        );
      },
    });
  }

  async listReports(): Promise<ReportedCustomSet[]> {
    await this.accounts.ensureReady();
    const { rows: queue } = await this.accounts.pool.query<{ set_id: string }>(
      `SELECT set_id, max(created_at) AS reported_at FROM custom_set_reports WHERE resolved_at IS NULL
       GROUP BY set_id ORDER BY max(created_at) DESC LIMIT $1`,
      [queueLimit],
    );
    const setIds = queue.map((row) => row.set_id);
    const { rows: sets } = await this.accounts.pool.query<CustomSetSummaryRow>(
      `${customSetSummarySql} WHERE s.id IN (SELECT set_id FROM custom_set_reports WHERE resolved_at IS NULL)`,
    );
    const { rows: reports } = await this.accounts.pool.query<ReportRow>(
      `SELECT r.set_id, r.reason, r.details, r.build, r.card_number, a.display_name AS reporter_name, r.created_at
       FROM custom_set_reports r LEFT JOIN accounts a ON a.id=r.reporter_account_id
       WHERE r.resolved_at IS NULL ORDER BY r.created_at DESC, r.id DESC`,
    );
    return setIds.flatMap((setId) => {
      const set = sets.find((candidate) => candidate.set_id === setId);
      return set === undefined
        ? []
        : [
            {
              set: toCustomSetSummary(set),
              moderationState: set.moderation_state,
              reports: reports.filter((report) => report.set_id === setId).map(toCustomReport),
            },
          ];
    });
  }

  async resolveReports({ staffAccountId, setId, input }: ResolveParams): Promise<void> {
    const isBlocked = input.resolution === CustomReportResolution.BLOCK.value;
    await runCustomCardsTransaction({
      accounts: this.accounts,
      accountId: staffAccountId,
      work: async (database) => {
        await requireReportsRevision({ database, setId, expected: input.expected });
        await database.query("UPDATE custom_sets SET moderation_state=$2, moderation_note=$3 WHERE id=$1", [
          setId,
          isBlocked ? CustomSetModerationState.BLOCKED.value : CustomSetModerationState.OK.value,
          isBlocked ? (input.note ?? null) : null,
        ]);
        await database.query(
          `UPDATE custom_set_reports SET resolved_at=$2, resolution=$3, resolved_by_account_id=$4
           WHERE set_id=$1 AND resolved_at IS NULL`,
          [setId, Date.now(), input.resolution, staffAccountId],
        );
      },
    });
  }

  async listListingRequests(): Promise<CustomListingRequest[]> {
    await this.accounts.ensureReady();
    const { rows } = await this.accounts.pool.query<CustomSetSummaryRow>(
      `${customSetSummarySql} WHERE s.listing_status=$3 AND ${customSetSharedCondition.sql}
       ORDER BY s.listing_requested_at, s.id LIMIT $4`,
      [...customSetSharedCondition.values, CustomListingStatus.PENDING.value, queueLimit],
    );
    return rows.map((row) => ({ set: toCustomSetSummary(row), requestedAt: Number(row.listing_requested_at) }));
  }

  async decideListing({ setId, input }: ListingParams): Promise<void> {
    await this.accounts.ensureReady();
    const isApproved = input.decision === CustomListingDecision.APPROVE.value;
    const openCondition = `id=$1 AND deleted_at IS NULL AND moderation_state=$2 AND visibility<>$3
      AND (listing_status=$4 OR (listing_status=$5 AND $6::boolean))`;
    const openValues = [
      setId,
      CustomSetModerationState.OK.value,
      CustomSetVisibility.DRAFT.value,
      CustomListingStatus.PENDING.value,
      CustomListingStatus.APPROVED.value,
      !isApproved,
    ];
    const decided = await this.accounts.pool.query(
      `UPDATE custom_sets SET listing_status=$7, listing_note=$8, visibility=$9, listed_at=$10
       WHERE ${openCondition} AND published_build=$11`,
      [
        ...openValues,
        isApproved ? CustomListingStatus.APPROVED.value : CustomListingStatus.REJECTED.value,
        input.note ?? null,
        isApproved ? CustomSetVisibility.LISTED.value : CustomSetVisibility.UNLISTED.value,
        isApproved ? Date.now() : null,
        input.expectedBuild,
      ],
    );
    if (decided.rowCount !== 1) {
      const open = await this.accounts.pool.query(`SELECT 1 FROM custom_sets WHERE ${openCondition}`, openValues);
      throw new CustomCardsFailure(
        open.rowCount ? CustomCardsError.REPORTS_CHANGED.value : CustomCardsError.SET_NOT_FOUND.value,
      );
    }
  }
}

async function requireReportsRevision({ database, setId, expected }: RevisionParams): Promise<void> {
  const { rows: sets } = await database.query<{ moderation_state: CustomSetModerationState }>(
    "SELECT moderation_state FROM custom_sets WHERE id=$1 FOR UPDATE",
    [setId],
  );
  if (sets[0] === undefined) {
    throw new CustomCardsFailure(CustomCardsError.SET_NOT_FOUND.value);
  }
  const { rows: reports } = await database.query<{ latest: string | null }>(
    "SELECT max(created_at) AS latest FROM custom_set_reports WHERE set_id=$1 AND resolved_at IS NULL",
    [setId],
  );
  const latest = reports[0]?.latest ?? null;
  const latestReportAt = latest === null ? null : Number(latest);
  if (sets[0].moderation_state !== expected.moderationState || latestReportAt !== expected.latestReportAt) {
    throw new CustomCardsFailure(CustomCardsError.REPORTS_CHANGED.value);
  }
}

function toCustomReport(row: ReportRow): CustomReport {
  return {
    reason: row.reason,
    details: row.details,
    build: row.build,
    cardNumber: row.card_number,
    reporterName: row.reporter_name,
    createdAt: Number(row.created_at),
  };
}
