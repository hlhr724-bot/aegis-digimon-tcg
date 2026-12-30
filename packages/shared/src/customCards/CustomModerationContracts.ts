import type { CustomListingDecision } from "#shared/customCards/CustomListingDecision";
import type { CustomReportReason } from "#shared/customCards/CustomReportReason";
import type { CustomReportResolution } from "#shared/customCards/CustomReportResolution";
import type { CustomSetSummary } from "#shared/customCards/CustomSetContracts";
import type { CustomSetModerationState } from "#shared/customCards/CustomSetModerationState";

export interface CreateCustomReportRequest {
  reason: CustomReportReason;
  details?: string;
  build: number;
  cardNumber?: number;
}

export interface CustomReport {
  reason: CustomReportReason;
  details: string | null;
  build: number;
  cardNumber: number | null;
  reporterName: string | null;
  createdAt: number;
}

export interface ReportedCustomSet {
  set: CustomSetSummary;
  moderationState: CustomSetModerationState;
  reports: CustomReport[];
}

export interface CustomReportsResponse {
  sets: ReportedCustomSet[];
}

export interface CustomReportsRevision {
  moderationState: CustomSetModerationState;
  latestReportAt: number | null;
}

export interface ResolveCustomReportsRequest {
  resolution: CustomReportResolution;
  expected: CustomReportsRevision;
  note?: string;
}

export interface CustomListingRequest {
  set: CustomSetSummary;
  requestedAt: number;
}

export interface CustomListingRequestsResponse {
  requests: CustomListingRequest[];
}

export interface DecideCustomListingRequest {
  expectedBuild: number;
  decision: CustomListingDecision;
  note?: string;
}
