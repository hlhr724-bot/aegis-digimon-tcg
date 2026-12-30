import { parseCustomCardsPath } from "@/customCards/navigation/parseCustomCardsPath";
import type { AppRoute } from "@/routes";

export function parseSetLink(link: string): AppRoute | undefined {
  try {
    const route = parseCustomCardsPath(new URL(link, window.location.origin).pathname);
    return route?.customCards?.kind === "set" ? route : undefined;
  } catch {
    return undefined;
  }
}
