export type ReplayFrameCard = {
  instanceId?: string;
  cardId?: string;
  artId?: string;
  ownerSeat?: number;
  faceUp?: boolean;
};

export type ReplayFramePermanent = {
  topCard?: ReplayFrameCard;
  stack?: Iterable<ReplayFrameCard>;
  linked?: Iterable<ReplayFrameCard>;
  isSuspended?: boolean;
};

export type ReplayFramePlayer = {
  hand?: Iterable<ReplayFrameCard>;
  handCount?: number;
  securityCount?: number;
  securityView?: Iterable<ReplayFrameCard>;
  trash?: Iterable<ReplayFrameCard>;
  delayZone?: Iterable<ReplayFrameCard>;
  battleArea?: Iterable<ReplayFramePermanent>;
  breeding?: ReplayFramePermanent;
};
