import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";

export type CustomDeckTarget =
  | { kind: "deck"; deckId: string; build?: number }
  | { kind: "newDeck"; setId: string; build?: number }
  | { kind: "showcaseDeck"; setId: string; deckId?: string };

export type CustomPlayTarget = {
  kind: "play";
  setId?: string;
  build?: number;
  deckId?: string;
  isShowcase?: boolean;
  mode?: CustomPlayMode;
  roomCode?: string;
  hostsRoom?: boolean;
};

export type CustomCardsRoute =
  | { kind: "browse" }
  | { kind: "lab" }
  | { kind: "set"; setId: string }
  | { kind: "workspace"; setId: string }
  | { kind: "card"; setId: string; cardNumber?: number }
  | CustomDeckTarget
  | CustomPlayTarget;
