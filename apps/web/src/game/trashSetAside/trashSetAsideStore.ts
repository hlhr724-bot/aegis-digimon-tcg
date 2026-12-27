import { createMatchIdListStore } from "@/game/matchIdList/createMatchIdListStore";

type ToggleParams = { matchId: string; instanceId: string };

const store = createMatchIdListStore({ storageKey: "aegis.match.trash-set-aside" });

export const trashSetAsideStore = {
  getInstanceIds: store.getIds,
  toggle({ matchId, instanceId }: ToggleParams) {
    const instanceIds = store.getIds(matchId);
    store.setIds({
      matchId,
      ids: instanceIds.includes(instanceId)
        ? instanceIds.filter((id) => id !== instanceId)
        : [...instanceIds, instanceId],
    });
  },
  subscribe: store.subscribe,
};
