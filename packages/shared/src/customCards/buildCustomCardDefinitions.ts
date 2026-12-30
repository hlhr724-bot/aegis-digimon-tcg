import { buildCustomCardDefinition } from "#shared/customCards/buildCustomCardDefinition";
import type { CustomBuildReference } from "#shared/customCards/CustomBuildReference";
import type { CustomCardDefinition } from "#shared/customCards/CustomCardDefinition";
import type { CustomSetCard } from "#shared/customCards/CustomSetContracts";
import { getHalfScriptedSentences } from "#shared/customCards/getHalfScriptedSentences";
import { isScriptedCustomCard } from "#shared/customCards/isScriptedCustomCard";
import { readCustomScriptText } from "#shared/customCards/script/readCustomScriptText";

type DefinitionCard = Pick<CustomSetCard, "cardNumber" | "facts" | "faceImageHash" | "script" | "scriptProblems">;
type Params = { cards: readonly DefinitionCard[]; setCode: string; customBuild: CustomBuildReference };

export function buildCustomCardDefinitions({ cards, setCode, customBuild }: Params): CustomCardDefinition[] {
  return cards.map((card) =>
    buildCustomCardDefinition({
      facts: card.facts,
      identity: {
        ...customBuild,
        cardNumber: card.cardNumber,
        setCode,
        isScripted: isScriptedCustomCard(card),
        faceImageHash: card.faceImageHash ?? "",
        ...getHalfScriptedSentences({
          texts: card.facts,
          script: readCustomScriptText(card.script),
        }),
      },
    }),
  );
}
