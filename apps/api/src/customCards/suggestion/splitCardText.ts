import { hasPrintedCopyLimit } from "@aegis/shared/customCards/hasPrintedCopyLimit";
import { splitPrintedClauses } from "@aegis/shared/effects/printedClauses";
import type { CardTextClause } from "#api/customCards/suggestion/CardTextClause";
import { CardTextClauseKind } from "#api/customCards/suggestion/CardTextClauseKind";
import { separateJoinedLines } from "#api/customCards/suggestion/separateJoinedLines";

type Span = { start: number; end: number };
type FoundClause = CardTextClause & { start: number };

const requirementLine =
  /^\s*(?:\[(?:Digivolve|DNA Digivol\w+|App Fusion|DigiXros[^\]]*|Assembly[^\]]*|Link|Burst Digivolve)\]|[＜<]?(?:Burst |DNA )?Digivol(?:ve|ution): |[＜<]?(?:DigiXros|Assembly) -\d|Digivolve unsuspended with|If \d such cards are)/i;
const requirementStart =
  /\[(?:Digivolve|DNA Digivol\w+|App Fusion|DigiXros[^\]]*|Assembly[^\]]*|Link|Burst Digivolve)\]|(?<!Burst |DNA |\w)Digivolve: |(?<![[＜<\w])DigiXros -\d+: /gi;
const requirementEnd =
  /(?:: ?[Cc]ost \d+(?: by returning 1 \[[^\]]*\] to (?:the |your )?hand)?|(?:stacked on top of each other|on top and digivolve|Digimon['’]s top card|reduces the play cost)\.?\)?)\.?(?=\s*(?:$|[A-Z[(<＜]))/g;
const digivolution = /^(?:\[Digivolve\]|Digivolve: )/i;
const keywordAfterRequirement = /(?<!w\/\s?|with |or |^\s*)[＜<]/;
const ruleLine = /^\s*\(Rule\)/;
const leadingKeyword = /^\s*([＜<][^＞>]*[＞>])\s*(?:\([^()]*(?:\([^()]*\)[^()]*)*\))?\s*\.?/;
const keywordWithBody = /delay|digi-?burst|use req/i;
const trailingKeywords =
  /(?<=\.)\s*(?:[＜<](?!\[|Draw|Recovery|De-Digivolve)[^＞>]*[＞>]\s*(?:\([^()]*(?:\([^()]*\)[^()]*)*\))?\s*\.?\s*)+$/i;
const keywordsAfterEffect =
  /(?<=[.)])[^\S\n]*(?:[＜<](?!\[|Draw|Recovery|De-Digivolve|Save|Blitz|Digi-?Burst|Delay|Mind Link)[^＞>]*[＞>]\s*(?:\([^()]*(?:\([^()]*\)[^()]*)*\))?\s*\.?\s*)+$/i;

export function splitCardText(text: string): CardTextClause[] {
  const printed = separateJoinedLines(text);
  const found: FoundClause[] = [];
  let remaining = printed;

  function take({ start, end, kind }: Span & { kind: CardTextClauseKind }): void {
    const clause = remaining.slice(start, end).trimStart();
    if (clause !== "") {
      found.push({ start: end - clause.length, kind, text: clause.trimEnd(), labels: [] });
    }
    remaining = remaining.slice(0, start) + " ".repeat(end - start) + remaining.slice(end);
  }

  for (const line of listLines(printed)) {
    if (requirementLine.test(line.text)) {
      for (const span of listRequirementSpans(line.text)) {
        const isDigivolution = digivolution.test(line.text.slice(span.start, span.end).trim());
        take({
          start: line.start + span.start,
          end: line.start + span.end,
          kind: (isDigivolution ? CardTextClauseKind.DIGIVOLUTION : CardTextClauseKind.UNSUPPORTED).value,
        });
      }
    } else if (ruleLine.test(line.text) || hasPrintedCopyLimit(line.text)) {
      take({ start: line.start, end: line.start + line.text.length, kind: CardTextClauseKind.UNSUPPORTED.value });
    }
  }

  const timedStart = getTimedStart(remaining);
  for (const line of listLines(remaining)) {
    const keywords = listLeadingKeywordSpans(line.text);
    const isKeywordLine = line.text.slice(keywords.at(-1)?.end ?? 0).trim() === "";
    const followsLabel = remaining.slice(0, line.start).trimEnd().endsWith("]");
    if (line.start < timedStart || (isKeywordLine && !followsLabel)) {
      for (const span of keywords) {
        take({
          start: line.start + span.start,
          end: line.start + span.end,
          kind: CardTextClauseKind.KEYWORD.value,
        });
      }
    }
  }
  for (const line of listLines(remaining.slice(0, getTimedStart(remaining)))) {
    const keywordStart = line.text.search(trailingKeywords);
    if (keywordStart > 0) {
      for (const span of listLeadingKeywordSpans(line.text.slice(keywordStart))) {
        take({
          start: line.start + keywordStart + span.start,
          end: line.start + keywordStart + span.end,
          kind: CardTextClauseKind.KEYWORD.value,
        });
      }
    }
  }
  for (const line of listLines(remaining.slice(0, getTimedStart(remaining)))) {
    take({ start: line.start, end: line.start + line.text.length, kind: CardTextClauseKind.UNTIMED.value });
  }

  let searchStart = 0;
  for (const { text: clause, labels } of splitPrintedClauses(remaining)) {
    const start = remaining.indexOf(getFirstLine(clause), searchStart);
    searchStart = start + 1;
    const keywordStart = clause.search(keywordsAfterEffect);
    const effect = keywordStart < 0 ? clause : clause.slice(0, keywordStart).trimEnd();
    found.push({
      start,
      kind: CardTextClauseKind.TIMED.value,
      text: effect.replace(/\s*\n\s*/g, "\n"),
      labels: [...labels],
    });
    for (const span of keywordStart < 0 ? [] : listLeadingKeywordSpans(clause.slice(keywordStart))) {
      found.push({
        start: start + keywordStart + span.start,
        kind: CardTextClauseKind.KEYWORD.value,
        text: clause.slice(keywordStart + span.start, keywordStart + span.end).trim(),
        labels: [],
      });
    }
  }
  return found
    .sort((first, second) => first.start - second.start)
    .map(({ kind, text: clause, labels }) => ({ kind, text: clause, labels }));
}

function listLines(text: string): { start: number; text: string }[] {
  return [...text.matchAll(/[^\n]+/g)].map((match) => ({ start: match.index, text: match[0] }));
}

function getFirstLine(text: string): string {
  return text.split("\n", 1)[0] ?? "";
}

function getTimedStart(text: string): number {
  const [first] = splitPrintedClauses(text);
  return first === undefined ? text.length : text.indexOf(getFirstLine(first.text));
}

function listRequirementSpans(line: string): Span[] {
  const keywordStart = line.search(keywordAfterRequirement);
  const end = Math.min(getTimedStart(line), keywordStart < 0 ? line.length : keywordStart);
  const starts = [...line.matchAll(requirementStart)].map(({ index }) => index).filter((index) => index < end);
  const first = starts[0] ?? 0;
  const boundaries = line.slice(0, first).trim() === "" ? [0, ...starts.slice(1)] : [0, ...starts];
  return boundaries.map((start, index) => {
    const spanEnd = boundaries[index + 1] ?? end;
    const printedEnd = [...line.slice(start, spanEnd).matchAll(requirementEnd)].at(-1);
    return { start, end: printedEnd ? start + printedEnd.index + printedEnd[0].length : spanEnd };
  });
}

function listLeadingKeywordSpans(line: string): Span[] {
  const spans: Span[] = [];
  let start = 0;
  for (;;) {
    const match = leadingKeyword.exec(line.slice(start));
    if (match === null || keywordWithBody.test(match[1] ?? "")) {
      return spans;
    }
    const end = start + match[0].length;
    if (!/^\s*(?:$|[＜<[A-Z])/.test(line.slice(end))) {
      return spans;
    }
    spans.push({ start, end });
    start = end;
  }
}
