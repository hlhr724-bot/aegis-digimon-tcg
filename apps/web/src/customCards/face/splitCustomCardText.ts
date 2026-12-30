import { faceUpSecurityLabel } from "@aegis/shared/customCards/faceUpSecurityLabel";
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
  "App Fusion",
  "Start of (?:Your|Opponent['’]s|All) (?:Turns?|Main Phase)",
  "End of (?:Your|Opponent['’]s|All) Turns?",
  "End of Attack",
].join("|");

const EMPHASIS = new RegExp(
  `(${faceUpSecurityLabel})|(\\[(?:${TIMINGS})\\]|[\\[＜<](?:Assembly|DigiXros) -\\d+[\\]＞>])|(\\[(?:Once|Twice) Per Turn\\])|([＜<][A-Z][^＜＞<>]*[＞>])|(\\([^()]*\\))`,
  "g",
);

const DNA_LABEL = "[DNA Digivolve]";
const MATERIAL_COLOR = /\b(red|blue|yellow|green|black|purple|white)\b(?=\/|\s+Lv\.)/i;

function buildEmphasizedRun(match: RegExpExecArray): CustomCardTextRun {
  const [, faceUpSecurity, timing, useLimit, keyword] = match;
  const whole = match[0];
  const label = whole.slice(1, -1);
  if (faceUpSecurity) {
    return { text: label, tone: CustomCardTextTone.FACE_UP_SECURITY.value };
  }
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

function splitMaterialColors(run: CustomCardTextRun): CustomCardTextRun[] {
  if (run.tone !== CustomCardTextTone.PLAIN.value) {
    return [run];
  }
  return run.text.split(MATERIAL_COLOR).map((text, index) => ({
    text: index % 2 === 0 ? text : text.toLowerCase(),
    tone: index % 2 === 0 ? run.tone : CustomCardTextTone.COLOR.value,
  }));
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
  const printedRuns = paragraph.startsWith(DNA_LABEL) ? runs.flatMap(splitMaterialColors) : runs;
  return printedRuns.filter((run) => run.text !== "");
}

export function splitCustomCardText(text: string): CustomCardTextRun[][] {
  return text
    .split("\n")
    .map((paragraph) => splitParagraph(paragraph.trim()))
    .filter((runs) => runs.length > 0);
}
