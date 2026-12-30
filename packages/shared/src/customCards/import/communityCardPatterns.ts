import { communityCardColors } from "#shared/customCards/import/communityCardColors";

const dualCost = "D";
const color = `(?:${communityCardColors.map(([emoji]) => emoji).join("|")})`;
const colorRun = `${color}+`;
const costStart = `\\((\\d+|${dualCost})\\)\\s*(${colorRun})\\s*`;

export const communityCardPatterns = {
  dualCost,
  colorRun,
  costStart: new RegExp(costStart, "u"),
  costHeaderLine: new RegExp(`^[^\\p{L}\\n]*?${costStart}`, "gmu"),
  costlessStart: new RegExp(`^[ ]*()(${colorRun})\\s*(?=[^\\n]*(?:\\n[^\\n]*){0,3}?\\bLv\\.?\\s*\\d)`, "mu"),
  costlessHeaderLine: new RegExp(
    `^[ ]*${colorRun}(?=[ ]*(?!${color}|Lv)\\S[^\\n]*(?:\\n[^\\n]*){0,3}?\\bLv\\.?\\s*\\d)`,
    "gmu",
  ),
  optionStart: new RegExp(
    `(?:^|\\s)\\((\\d+)\\)\\s*(${colorRun})?\\s*(\\p{Lu}[^\\n:]*?)\\s*(?::|\\n|$)\\s*(${colorRun})?`,
    "u",
  ),
};
