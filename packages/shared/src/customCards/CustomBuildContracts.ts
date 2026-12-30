import type { CustomBuildKind } from "#shared/customCards/CustomBuildKind";
import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import type { CustomCardDefinition } from "#shared/customCards/CustomCardDefinition";
import type { CustomBuildKeyword } from "#shared/customCards/CustomKeywordContracts";
import type { CustomPublishBlockerCode } from "#shared/customCards/CustomPublishBlockerCode";
import type { CompiledCard } from "#shared/effects/ir/card";

export interface CustomBuildSummary extends CustomBuildReference {
  kind: CustomBuildKind;
  version: number | null;
  notes: string;
  cardCount: number;
  manualCount: number;
  byteSize: number;
  createdAt: number;
}

export interface CustomBuildCard {
  definition: CustomCardDefinition;
  compiled: CompiledCard | null;
}

export interface CustomBuildShowcaseDeck {
  deckId: string;
  name: string;
  mainDeck: string[];
  eggDeck: string[];
}

export interface CustomBuildPayload extends CustomBuildReference {
  kind: CustomBuildKind;
  version: number | null;
  setCode: string;
  name: string;
  authorName: string;
  cards: CustomBuildCard[];
  showcaseDecks: CustomBuildShowcaseDeck[];
  keywords?: CustomBuildKeyword[];
  byteSize: number;
}

export interface CustomBuildResponse extends CustomBuildPayload {
  iconImageHash: string | null;
}

export interface CustomRoomSet extends CustomBuildReference {
  version: number | null;
  name: string;
  authorName: string;
  cardCount: number;
  manualCount: number;
  byteSize: number;
}

export interface CustomPublishBlocker {
  code: CustomPublishBlockerCode;
  cardNumber?: number;
  deckId?: string;
}

export type CreateCustomBuildRequest =
  | { kind: typeof CustomBuildKind.PREVIEW.value; notes: string }
  | { kind: typeof CustomBuildKind.PUBLISHED.value; notes: string; expectedUpdatedAt: number };

export type CreateCustomBuildResponse =
  | { ok: true; build: CustomBuildSummary }
  | { ok: false; blockers: CustomPublishBlocker[] };
