import { CustomCardTextTone } from "@/customCards/face/CustomCardTextTone";

export type CustomCardTextRun = { text: string; tone: CustomCardTextTone };

const TIMINGS = [
  "On Play",
  "When Digivolving",
  "When Attacking",
  "When Moving",
  "When Linking",
  "On Deletion",
  "Your Turn",
  "Opponent['’]s Turn",
  "All Turns",
  "Main",
  "Security",
  "Counter",
  "Hand",
  "Trash",
  "Breeding",
  "Rule",
  "Link",
  "Digivolve",
  "DNA Digivolve",
  "Burst Digivolve",
  "Start of (?:Your|Opponent['’]s|All) (?:Turns?|Main Phase)",
  "End of (?:Your|Opponent['’]s|All) Turns?",
  "End of Attack",
].join("|");

const EMPHASIS = new RegExp(
  `(\\[(?:${TIMINGS})\\])|(\\[(?:Once|Twice) Per Turn\\])|([＜<][A-Z][^＜＞<>]*[＞>])|(\\([^()]*\\))`,
  "g",
);

function buildEmphasizedRun(match: RegExpExecArray): CustomCardTextRun {
  const [, timing, useLimit, keyword] = match;
  const whole = match[0];
  const label = whole.slice(1, -1);
  if (timing) {
    return { text: label, tone: CustomCardTextTone.TIMING.value };
  }
  if (useLimit) {
    return { text: label, tone: CustomCardTextTone.USE_LIMIT.value };
  }
  if (keyword) {
    return { text: label, tone: CustomCardTextTone.KEYWORD.value };
  }
  return { text: whole, tone: CustomCardTextTone.REMINDER.value };
}

function splitParagraph(paragraph: string): CustomCardTextRun[] {
  const runs: CustomCardTextRun[] = [];
  let end = 0;
  for (const match of paragraph.matchAll(EMPHASIS)) {
    runs.push({ text: paragraph.slice(end, match.index), tone: CustomCardTextTone.PLAIN.value });
    runs.push(buildEmphasizedRun(match));
    end = match.index + match[0].length;
  }
  runs.push({ text: paragraph.slice(end), tone: CustomCardTextTone.PLAIN.value });
  return runs.filter((run) => run.text !== "");
}

export function splitCustomCardText(text: string): CustomCardTextRun[][] {
  return text
    .split("\n")
    .map((paragraph) => splitParagraph(paragraph.trim()))
    .filter((runs) => runs.length > 0);
}
