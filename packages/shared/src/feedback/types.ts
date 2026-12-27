import type {
  TournamentExpiredNotification,
  TournamentStartOverdueNotification,
} from "#shared/tournaments/TournamentOrganizerNotification";
import type {
  TournamentMatchReadyNotification,
  TournamentStartedNotification,
} from "#shared/tournaments/TournamentPlayerNotification";
import type { FeedbackStatus } from "#shared/feedback/FeedbackStatus";
import type { PlaytestStudyNotification } from "#shared/playtest/types";
import type { RankedReportRulingNotification } from "#shared/ranked/RankedContracts";
import type { ReplayCommentNotification } from "#shared/replays/comments/ReplayCommentNotification";
import type { PublicDeckCommentNotification } from "#shared/decks/PublicDeckCommentNotification";

export const SUBMITTABLE_FEEDBACK_KINDS = ["bug", "improvement", "other"] as const;
export type SubmittableFeedbackKind = (typeof SUBMITTABLE_FEEDBACK_KINDS)[number];
export const FEEDBACK_KINDS = [...SUBMITTABLE_FEEDBACK_KINDS, "official_tournament"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export type FeedbackStatusChange = {
  from: FeedbackStatus | null;
  to: FeedbackStatus;
  at: number;
  byReporter: boolean;
  comment: string | null;
};

export type OwnFeedbackReport = {
  id: number;
  kind: FeedbackKind;
  summary: string;
  description: string;
  cardIds: string[];
  createdAt: number;
  status: FeedbackStatus;
  finalReply: string | null;
  duplicateOfId: number | null;
  history: FeedbackStatusChange[];
  reopenDeadline: number | null;
  confirmedBug: boolean;
};

export type FeedbackReopenFailure =
  | "empty_comment"
  | "comment_too_long"
  | "not_closed"
  | "already_reopened"
  | "reopen_window_closed"
  | "not_found";

export type FeedbackWithdrawFailure = "not_withdrawable" | "not_found";

export type OwnFeedbackPage = {
  items: OwnFeedbackReport[];
  nextBefore: number | null;
  confirmedBugs: number;
  aegisCoins: number;
};

export type FeedbackTriageUpdate = {
  revision: number;
  status: FeedbackStatus;
  finalReply: string;
  internalNote: string;
  duplicateOfId: number | null;
  confirmedBug?: boolean;
};

export type FeedbackTriageFailure =
  | "invalid_status"
  | "invalid_revision"
  | "final_reply_required"
  | "final_reply_too_long"
  | "internal_note_too_long"
  | "duplicate_target_required"
  | "invalid_duplicate_target"
  | "stale_revision"
  | "not_found";

export const NOTIFICATION_KINDS = [
  "feedback_update",
  "playtest_study",
  "ranked_report_ruling",
  "friend_request",
  "friend_accepted",
  "tournament_start_overdue",
  "tournament_expired",
  "tournament_started",
  "tournament_match_ready",
  "public_deck_comment",
  "replay_comment",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export type FeedbackUpdateNotification = {
  feedbackId: number;
  summary: string;
  status: FeedbackStatus;
  previousStatus: FeedbackStatus;
  replyExcerpt: string | null;
  bugConfirmed: boolean;
};

export type NotificationBody =
  | { kind: "feedback_update"; payload: FeedbackUpdateNotification }
  | { kind: "playtest_study"; payload: PlaytestStudyNotification }
  | { kind: "ranked_report_ruling"; payload: RankedReportRulingNotification }
  | { kind: "friend_request"; payload: { accountId: string; displayName: string } }
  | { kind: "friend_accepted"; payload: { accountId: string; displayName: string } }
  | { kind: "tournament_start_overdue"; payload: TournamentStartOverdueNotification }
  | { kind: "tournament_expired"; payload: TournamentExpiredNotification }
  | { kind: "tournament_started"; payload: TournamentStartedNotification }
  | { kind: "tournament_match_ready"; payload: TournamentMatchReadyNotification }
  | { kind: "public_deck_comment"; payload: PublicDeckCommentNotification }
  | { kind: "replay_comment"; payload: ReplayCommentNotification };

export type AccountNotification = { id: number; createdAt: number; readAt: number | null } & NotificationBody;

export type NotificationPage = { items: AccountNotification[]; nextBefore: number | null; unread: number };
