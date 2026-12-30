import { MAX_REPORTED_CLICKS, type ClickReport, type ReportedClick } from "@aegis/shared/protocol/ClickReport";
import { isInputSource } from "@aegis/shared/protocol/isInputSource";

const CLICK_TARGET = /^[\w .:/-]{1,160}$/;
const MAX_AGE_MS = 600_000;
const MAX_PIXELS = 20_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
}

function isClickTarget(value: unknown): value is string {
  return typeof value === "string" && CLICK_TARGET.test(value);
}

function parseClick(value: unknown): ReportedClick[] {
  if (!isRecord(value) || !isCount(value.ageMs, MAX_AGE_MS) || !isClickTarget(value.target)) {
    return [];
  }
  const { ageMs, target, releasedOn, source, x, y } = value;
  return [
    {
      ageMs,
      target,
      ...(isClickTarget(releasedOn) ? { releasedOn } : {}),
      ...(isInputSource(source) ? { source } : {}),
      ...(isCount(x, MAX_PIXELS) && isCount(y, MAX_PIXELS) ? { x, y } : {}),
    },
  ];
}

export function parseClickReport(payload: unknown): ClickReport | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.clicks) || !Array.isArray(payload.viewport)) {
    return undefined;
  }
  const [width, height] = payload.viewport as unknown[];
  if (!isCount(width, MAX_PIXELS) || !isCount(height, MAX_PIXELS)) {
    return undefined;
  }
  const clicks = payload.clicks.slice(0, MAX_REPORTED_CLICKS).flatMap(parseClick);
  return clicks.length > 0 ? { viewport: [width, height], clicks } : undefined;
}
