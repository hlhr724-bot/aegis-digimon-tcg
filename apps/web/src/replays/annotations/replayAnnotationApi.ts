import type { ReplayAnnotations } from "@aegis/shared/replays/annotations/ReplayAnnotations";
import type { ReplayMarker } from "@aegis/shared/replays/annotations/ReplayMarker";
import type { ReplayNote } from "@aegis/shared/replays/annotations/ReplayNote";
import type { ReplayNoteDetails } from "@aegis/shared/replays/annotations/ReplayNoteDetails";
import { request } from "@/account/client";

type MarkerInput = { frameIndex: number; turn: number; emoji: string };
type NoteContent = Partial<ReplayNoteDetails> & { text: string };
type NoteInput = NoteContent & { frameIndex: number; turn: number };

const annotationsPath = (matchId: string) => `/replays/annotations/${encodeURIComponent(matchId)}`;
const itemPath = (matchId: string, kind: "markers" | "notes", id: string) =>
  `${annotationsPath(matchId)}/${kind}/${encodeURIComponent(id)}`;

export const replayAnnotationApi = {
  list: (matchId: string) => request<ReplayAnnotations>(annotationsPath(matchId)),
  addMarker: (matchId: string, input: MarkerInput) =>
    request<ReplayMarker>(`${annotationsPath(matchId)}/markers`, { method: "POST", body: JSON.stringify(input) }),
  removeMarker: (matchId: string, markerId: string) =>
    request<{ ok: true }>(itemPath(matchId, "markers", markerId), { method: "DELETE" }),
  addNote: (matchId: string, input: NoteInput) =>
    request<ReplayNote>(`${annotationsPath(matchId)}/notes`, { method: "POST", body: JSON.stringify(input) }),
  updateNote: (matchId: string, noteId: string, content: NoteContent) =>
    request<ReplayNote>(itemPath(matchId, "notes", noteId), { method: "PATCH", body: JSON.stringify(content) }),
  removeNote: (matchId: string, noteId: string) =>
    request<{ ok: true }>(itemPath(matchId, "notes", noteId), { method: "DELETE" }),
};
