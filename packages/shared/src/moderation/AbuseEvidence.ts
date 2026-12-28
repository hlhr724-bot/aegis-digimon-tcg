import type { AbuseReportSource } from "#shared/moderation/AbuseReportSource";

export type AbuseMessage = {
  senderId: string | null;
  text: string;
  original?: string;
  sentAt: number;
  spectator?: { number: number; name?: string };
};

export type AbuseEvidence = { source: AbuseReportSource; messages: AbuseMessage[] };
