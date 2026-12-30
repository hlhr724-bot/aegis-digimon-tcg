import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import { parseCustomCardId } from "#shared/customCards/parseCustomCardId";

type Params = { cardId: string; customBuild: CustomBuildReference };

export function isCardOfCustomBuild({ cardId, customBuild }: Params): boolean {
  const reference = parseCustomCardId(cardId);
  return reference?.setId === customBuild.setId && reference.build === customBuild.build;
}
