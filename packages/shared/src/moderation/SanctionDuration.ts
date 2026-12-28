export const SanctionDuration = {
  DAY: { name: "DAY", value: "day", days: 1, labelKey: "moderation.duration.day" },
  WEEK: { name: "WEEK", value: "week", days: 7, labelKey: "moderation.duration.week" },
  MONTH: { name: "MONTH", value: "month", days: 30, labelKey: "moderation.duration.month" },
  PERMANENT: { name: "PERMANENT", value: "permanent", days: null, labelKey: "moderation.duration.permanent" },
} as const;

export type SanctionDuration = (typeof SanctionDuration)[keyof typeof SanctionDuration]["value"];
