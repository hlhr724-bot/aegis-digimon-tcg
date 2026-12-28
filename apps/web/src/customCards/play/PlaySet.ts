export type PlaySet = { setId: string; name: string; isOwn: boolean };

export type PlaySets = { library: PlaySet[]; own: PlaySet[]; listed: PlaySet[] };
