import { fieldOrderStore } from "@/game/fieldOrder/fieldOrderStore";

type SaveFieldOrderParams = {
  matchId: string;
  ids: readonly string[];
};

export function saveFieldOrder({ matchId, ids }: SaveFieldOrderParams) {
  const otherIds = fieldOrderStore.getIds(matchId).filter((id) => !ids.includes(id));
  fieldOrderStore.setIds({ matchId, ids: [...ids, ...otherIds] });
}
