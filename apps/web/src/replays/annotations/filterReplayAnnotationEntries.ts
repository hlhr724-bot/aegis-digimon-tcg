import type { ReplayNoteCategory } from "@aegis/shared/replays/annotations/ReplayNoteCategory";
import type { ReplayAnnotationEntry } from "@/replays/annotations/buildReplayAnnotationEntries";

type Params = {
  entries: readonly ReplayAnnotationEntry[];
  category: ReplayNoteCategory | null;
  query: string;
};

export function filterReplayAnnotationEntries({ entries, category, query }: Params): readonly ReplayAnnotationEntry[] {
  const search = query.trim().toLowerCase();
  if (!category && !search) {
    return entries;
  }
  return entries.filter((entry) => {
    if (entry.kind !== "note" || (category && entry.note.category !== category)) {
      return false;
    }
    return `${entry.note.title ?? ""}\n${entry.note.text}`.toLowerCase().includes(search);
  });
}
