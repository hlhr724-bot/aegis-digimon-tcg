export type ReplayComment = {
  id: number;
  author: { id: string; displayName: string };
  frameIndex: number;
  turn: number;
  body: string;
  createdAt: number;
  canDelete: boolean;
};
