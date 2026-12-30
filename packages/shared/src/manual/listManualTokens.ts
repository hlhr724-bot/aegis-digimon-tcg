import type { CardDefinition } from "#shared/cards/types";
import { tokenDefinitions } from "#shared/cards/tokens";
import { customCardDefinitions } from "#shared/customCards/customCardDefinitions";
import { isCardOfCustomBuild } from "#shared/customCards/isCardOfCustomBuild";
import { parseCustomBuildReferences } from "#shared/customCards/parseCustomBuildReferences";

export function listManualTokens(customBuildReferences: string): CardDefinition[] {
  const builds = parseCustomBuildReferences(customBuildReferences) ?? [];
  const customTokens = [...customCardDefinitions.values()].filter(
    ({ cardId, isToken }) => isToken && builds.some((customBuild) => isCardOfCustomBuild({ cardId, customBuild })),
  );
  return [...customTokens, ...tokenDefinitions];
}
