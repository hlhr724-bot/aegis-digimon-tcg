import type { PrintedOnlyClause } from "@aegis/shared/customCards/PrintedOnlyClause";
import type { SentenceRow } from "@/customCards/editor/effects/getSentenceRows";

type Params = {
  rows: readonly SentenceRow[];
  removed: readonly SentenceRow[];
  change?: { row: SentenceRow; text: string };
  pausedEdits?: readonly string[];
};

type SentenceMarks = { printedOnlyClauses?: PrintedOnlyClause[]; pausedEdits: string[] };

export function moveSentenceMarks({ rows, removed, change, pausedEdits = [] }: Params): SentenceMarks {
  const occurrences = new Map<string, number>();
  const kept = rows.flatMap((row) => {
    const isChanged = row === change?.row;
    const isRemoved = removed.includes(row);
    if (isRemoved && !isChanged) {
      return [];
    }
    const { section } = row.location;
    const text = isChanged ? change.text : row.location.text;
    const id = JSON.stringify([section, text]);
    const occurrence = occurrences.get(id) ?? 0;
    occurrences.set(id, occurrence + 1);
    return isRemoved ? [] : [{ row, location: { section, text, occurrence } }];
  });
  const printedOnlyClauses = kept.filter(({ row }) => row.isPrintedOnly).map(({ location }) => location);
  return {
    printedOnlyClauses: printedOnlyClauses.length ? printedOnlyClauses : undefined,
    pausedEdits: kept
      .filter(({ row }) => pausedEdits.includes(JSON.stringify(row.location)))
      .map(({ location }) => JSON.stringify(location)),
  };
}
