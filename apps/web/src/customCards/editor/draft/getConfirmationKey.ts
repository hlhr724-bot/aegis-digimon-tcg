import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { getPrintedTextKey } from "@/customCards/editor/draft/getPrintedTextKey";

type Params = { facts: CustomCardFacts; scriptText: string };

export function getConfirmationKey({ facts, scriptText }: Params): string {
  return JSON.stringify([getPrintedTextKey(facts), scriptText.trim()]);
}
