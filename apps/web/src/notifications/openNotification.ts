import type { AccountNotification } from "@aegis/shared/feedback/types";
import { findReplayCommentLink } from "@/replays/comments/findReplayCommentLink";
import { pathForRoute } from "@/routes";

type OpenNotificationParams = {
  notification: AccountNotification;
  onOpenFeedback: (feedbackId?: number) => void;
};

export function openNotification({ notification, onOpenFeedback }: OpenNotificationParams): void {
  if (notification.kind === "ranked_report_ruling") {
    return;
  }
  if (notification.kind === "playtest_study") {
    if (notification.payload.closesAt > Date.now()) {
      window.open(notification.payload.link, "_blank", "noopener");
    }
    return;
  }
  if (
    notification.kind === "tournament_start_overdue" ||
    notification.kind === "tournament_expired" ||
    notification.kind === "tournament_started" ||
    notification.kind === "tournament_match_ready"
  ) {
    window.location.assign(
      pathForRoute({ screen: "tournaments", tournament: { kind: "detail", id: notification.payload.tournamentId } }),
    );
    return;
  }
  if (notification.kind === "public_deck_comment") {
    window.location.assign(pathForRoute({ screen: "community", communityDeckId: notification.payload.publicDeckId }));
    return;
  }
  if (notification.kind === "replay_comment") {
    void findReplayCommentLink(notification.payload).then((link) => window.location.assign(link));
    return;
  }
  if (notification.kind === "friend_request" || notification.kind === "friend_accepted") {
    window.location.assign("/friends");
    return;
  }
  onOpenFeedback(notification.payload.feedbackId);
}
