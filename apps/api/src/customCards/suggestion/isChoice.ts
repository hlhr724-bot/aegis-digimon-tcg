import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";

export function isChoice({ template }: ClauseTemplate): boolean {
  return /\bmay\b/.test(template);
}
