import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomBuildKeyword } from "@aegis/shared/customCards/CustomKeywordContracts";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { formatCustomKeywordToken } from "@aegis/shared/customCards/formatCustomKeywordToken";
import { normalizeCustomKeywordName } from "@aegis/shared/customCards/normalizeCustomKeywordName";
import { parseCustomCardId } from "@aegis/shared/customCards/parseCustomCardId";

type KnownKeyword = Pick<CustomBuildKeyword, "name" | "reminder">;
type RegisterParams = { customBuild: CustomBuildReference; keywords: readonly CustomBuildKeyword[] };
type PrintedParams = { cardId: string; name: string };

const keywordsByToken = new Map<string, KnownKeyword>();
const keywordsByName = new Map<string, KnownKeyword>();

function formatNameKey({ customBuild, name }: { customBuild: CustomBuildReference; name: string }): string {
  return `${formatCustomBuildReference(customBuild)}:${normalizeCustomKeywordName(name)}`;
}

export const customKeywordRegistry = {
  register: ({ customBuild, keywords }: RegisterParams): void => {
    for (const { keywordId, name, reminder } of keywords) {
      keywordsByToken.set(formatCustomKeywordToken({ customBuild, keywordId }), { name, reminder });
      keywordsByName.set(formatNameKey({ customBuild, name }), { name, reminder });
    }
  },
  get: (token: string): KnownKeyword | undefined => keywordsByToken.get(token),
  findPrinted: ({ cardId, name }: PrintedParams): KnownKeyword | undefined => {
    const customBuild = parseCustomCardId(cardId);
    return customBuild && keywordsByName.get(formatNameKey({ customBuild, name }));
  },
};
