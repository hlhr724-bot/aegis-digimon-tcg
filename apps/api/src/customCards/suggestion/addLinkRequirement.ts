import { parseLinkCategory } from "@aegis/shared/cards/parseLinkCategory";
import type { AuthorScript } from "@aegis/shared/customCards/script/getAuthorScript";
import { validateCustomScript } from "@aegis/shared/customCards/script/validateCustomScript";

type Params = { script: AuthorScript; text?: string };

export function addLinkRequirement({ script, text = "" }: Params): AuthorScript {
  const category = parseLinkCategory(text);
  const cost = /\bCost\s+(\d+)/i.exec(text)?.[1];
  if (cost === undefined || category === undefined || !("tokens" in category) || category.match !== "trait") {
    return script;
  }
  const linked = { ...script, linkRequirement: [{ traits: category.tokens, cost: Number(cost) }] };
  return validateCustomScript(linked).isValid ? linked : script;
}
