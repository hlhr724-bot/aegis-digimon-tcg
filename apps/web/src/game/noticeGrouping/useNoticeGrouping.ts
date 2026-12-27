import { useSyncExternalStore } from "react";
import { noticeGroupingPreference } from "@/game/noticeGrouping/noticeGroupingPreference";

export function useNoticeGrouping(): boolean {
  return useSyncExternalStore(noticeGroupingPreference.subscribe, noticeGroupingPreference.isEnabled, () => false);
}
