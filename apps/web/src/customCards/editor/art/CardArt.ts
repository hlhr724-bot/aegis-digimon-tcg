import type { ArtStatus } from "@/customCards/editor/art/ArtStatus";

export type CardArt = { blob: Blob | null; hash: string | null; status: ArtStatus; error?: unknown };
