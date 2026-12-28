export const AbuseReportSource = {
  MATCH_CHAT: { name: "MATCH_CHAT", value: "match_chat" },
  DIRECT_MESSAGE: { name: "DIRECT_MESSAGE", value: "direct_message" },
} as const;

export type AbuseReportSource = (typeof AbuseReportSource)[keyof typeof AbuseReportSource]["value"];
