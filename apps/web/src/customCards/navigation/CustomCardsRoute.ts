import type { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { CustomRoomInvite } from "@/customCards/play/CustomRoomInvite";

export type DeckRoom = Pick<CustomRoomInvite, "code" | "mode">;

export type CustomDeckTarget =
  | { kind: "deck"; deckId: string; build?: number; room?: DeckRoom }
  | { kind: "newDeck"; setId: string; build?: number; room?: DeckRoom }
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
