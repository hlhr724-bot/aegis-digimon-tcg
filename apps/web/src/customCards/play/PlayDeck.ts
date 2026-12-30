import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";

export type PlayDeck = { deckId: string; name: string; isShowcase: boolean; deck: ResolvedCustomDeck };
