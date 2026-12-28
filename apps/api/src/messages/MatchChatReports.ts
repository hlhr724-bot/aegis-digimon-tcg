import type { AccountStore } from "#api/accounts/AccountStore";
import { FeedbackStore } from "#api/bugs/FeedbackStore";
import { tokenBucketLimiter } from "#api/http/rateLimit";
import type { AbuseMessage } from "@aegis/shared/moderation/AbuseEvidence";
import { AbuseReportSource } from "@aegis/shared/moderation/AbuseReportSource";
import type { Seat } from "@aegis/shared/schema/enums";

const HISTORY_LIMIT = 20;
const allowReport = tokenBucketLimiter({ capacity: 5, refillMs: 60_000 });

type RelayedMessage = AbuseMessage & { hiddenFrom: ReadonlySet<string> };
type RecordParams = {
  seat: Seat;
  accountId: string | undefined;
  text: string;
  original: string;
  hiddenFrom: ReadonlySet<string>;
};
type RecordSpectatorParams = Omit<RecordParams, "seat"> & { spectator: NonNullable<AbuseMessage["spectator"]> };
type Reporter = { seat: Seat; accountId: string };
type ReportParams = Reporter & { matchId: string };

export class MatchChatReports {
  private readonly messagesBySeat = new Map<Seat, RelayedMessage[]>();
  private spectatorMessages: RelayedMessage[] = [];
  private readonly reportByAccount = new Map<string, Promise<number>>();

  constructor(
    private readonly accounts: () => AccountStore,
    private readonly now: () => number = Date.now,
  ) {}

  record({ seat, ...message }: RecordParams): void {
    const messages = this.messagesBySeat.get(seat) ?? [];
    this.messagesBySeat.set(seat, [...messages.slice(1 - HISTORY_LIMIT), this.buildMessage(message)]);
  }

  recordSpectator({ spectator, ...message }: RecordSpectatorParams): void {
    this.spectatorMessages = [
      ...this.spectatorMessages.slice(1 - HISTORY_LIMIT),
      { ...this.buildMessage(message), spectator },
    ];
  }

  canReport(reporter: Reporter): boolean {
    return !this.reportByAccount.has(reporter.accountId) && this.findEvidence(reporter).length > 0;
  }

  async report({ seat, accountId, matchId }: ReportParams): Promise<boolean> {
    const messages = this.findEvidence({ seat, accountId }).map(({ hiddenFrom: _, ...message }) => message);
    let saved = this.reportByAccount.get(accountId);
    if (!saved) {
      if (!messages.length || !allowReport(accountId)) {
        return false;
      }
      saved = new FeedbackStore(this.accounts()).save(
        {
          kind: "other",
          summary: "Match chat abuse report",
          description: messages.map(buildTranscriptLine).join("\n"),
          cardIds: [],
          matchId,
          abuse: { source: AbuseReportSource.MATCH_CHAT.value, messages },
        },
        accountId,
        false,
      );
      this.reportByAccount.set(accountId, saved);
    }
    try {
      await saved;
      return true;
    } catch {
      this.reportByAccount.delete(accountId);
      return false;
    }
  }

  clear(): void {
    this.messagesBySeat.clear();
    this.spectatorMessages = [];
    this.reportByAccount.clear();
  }

  private buildMessage({ accountId, text, original, hiddenFrom }: Omit<RecordParams, "seat">): RelayedMessage {
    return {
      senderId: accountId ?? null,
      text,
      ...(original === text ? {} : { original }),
      sentAt: this.now(),
      hiddenFrom,
    };
  }

  private findEvidence({ seat, accountId }: Reporter): RelayedMessage[] {
    const opponentSeat: Seat = seat === 0 ? 1 : 0;
    return [...(this.messagesBySeat.get(opponentSeat) ?? []), ...this.spectatorMessages]
      .filter((message) => message.senderId !== accountId && !message.hiddenFrom.has(accountId))
      .sort((first, second) => first.sentAt - second.sentAt);
  }
}

function buildTranscriptLine({ text, spectator }: AbuseMessage): string {
  return `${spectator ? (spectator.name ?? `Spectator ${spectator.number}`) : "Opponent"}: ${text}`;
}
