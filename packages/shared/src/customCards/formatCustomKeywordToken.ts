import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import { customKeywordTokenPrefix } from "#shared/customCards/customKeywordTokenPrefix";
import { formatCustomBuildReference } from "#shared/customCards/formatCustomBuildReference";

type Params = { customBuild: CustomBuildReference; keywordId: string };

export function formatCustomKeywordToken({ customBuild, keywordId }: Params): string {
  return `${customKeywordTokenPrefix}${formatCustomBuildReference(customBuild)}:${keywordId}`;
}
