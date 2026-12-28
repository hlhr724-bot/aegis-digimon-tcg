import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardFieldsByKind } from "@aegis/shared/customCards/customCardFieldsByKind";
import { isDualDraft } from "@/customCards/editor/draft/isDualDraft";

type Params = Pick<CustomCardFacts, "kind" | "optionName" | "overflowMemory" | "linkDp">;

export function isLinkDraft(facts: Params): boolean {
  const fields = customCardFieldsByKind[facts.kind];
  const isAce = fields.includes("overflowMemory") && facts.overflowMemory !== undefined;
  return fields.includes("linkDp") && facts.linkDp !== undefined && !isAce && !isDualDraft(facts);
}
