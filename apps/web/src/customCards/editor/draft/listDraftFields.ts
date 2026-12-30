import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { customCardFieldsByKind } from "@aegis/shared/customCards/customCardFieldsByKind";
import { customTokenForbiddenFields } from "@aegis/shared/customCards/customTokenForbiddenFields";
import { isTokenDraft } from "@/customCards/editor/draft/isTokenDraft";

type DraftField = (typeof customCardFieldsByKind)[CustomCardFacts["kind"]][number];

export function listDraftFields(facts: Pick<CustomCardFacts, "kind" | "isToken">): readonly DraftField[] {
  const fields = customCardFieldsByKind[facts.kind];
  return isTokenDraft(facts)
    ? fields.filter((field) => !customTokenForbiddenFields.some((forbidden) => forbidden === field))
    : fields;
}
