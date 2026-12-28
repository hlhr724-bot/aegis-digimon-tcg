import type { Server } from "colyseus";
import { CUSTOM_QUEUE_ANY } from "@aegis/shared/customCards/customQueueAny";
import { parseCustomQueue } from "#api/rooms/customMatch/parseCustomQueue";

export function filterByCustomQueue(handler: ReturnType<Server["define"]>): void {
  handler.filterBy(["customQueue"]);
  const getFilterOptions = handler.getFilterOptions.bind(handler);
  handler.getFilterOptions = (options) =>
    getFilterOptions({ ...options, customQueue: parseCustomQueue(options) ?? CUSTOM_QUEUE_ANY });
}
