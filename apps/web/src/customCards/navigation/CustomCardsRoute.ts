import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";

export type CustomDeckTarget =
  | { kind: "deck"; deckId: string }
  | { kind: "newDeck"; setId: string }
  | { kind: "showcaseDeck"; setId: string; deckId?: string };

export type CustomPlayTarget = {
  kind: "play";
  setId?: string;
  build?: number;
  deckId?: string;
  mode?: CustomPlayMode;
  roomCode?: string;
  hostsRoom?: boolean;
};

export type CustomCardsRoute =
  | { kind: "browse" }
  | { kind: "mine" }
  | { kind: "set"; setId: string }
  | { kind: "workspace"; setId: string }
  | { kind: "card"; setId: string; cardNumber?: number }
  | CustomDeckTarget
  | CustomPlayTarget;
