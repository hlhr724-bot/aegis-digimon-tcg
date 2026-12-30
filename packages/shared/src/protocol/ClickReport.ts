import type { InputSource } from "#shared/protocol/InputSource";

export const MAX_REPORTED_CLICKS = 50;

export type ReportedClick = {
  ageMs: number;
  target: string;
  releasedOn?: string;
  source?: InputSource;
  x?: number;
  y?: number;
};

export type ClickReport = {
  viewport: [number, number];
  clicks: ReportedClick[];
};
