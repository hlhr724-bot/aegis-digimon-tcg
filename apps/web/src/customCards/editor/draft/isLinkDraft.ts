import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";
import { listDraftFields } from "@/customCards/editor/draft/listDraftFields";

type Params = Pick<CustomCardFacts, "kind" | "isToken" | "optionName" | "overflowMemory" | "linkDp">;

export function isLinkDraft(facts: Params): boolean {
  const fields = listDraftFields(facts);
  const isAce = fields.includes("overflowMemory") && facts.overflowMemory !== undefined;
  return fields.includes("linkDp") && facts.linkDp !== undefined && !isAce && !isDualDraft(facts);
}
