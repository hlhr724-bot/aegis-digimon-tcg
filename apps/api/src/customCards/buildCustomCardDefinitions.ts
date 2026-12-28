import { buildCustomCardDefinition } from "@aegis/shared/customCards/buildCustomCardDefinition";
import type { CustomBuildReference } from "@aegis/shared/customCards/CustomBuildReference";
import type { CustomCardDefinition } from "@aegis/shared/customCards/CustomCardDefinition";
import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import { getHalfScriptedSentences } from "@aegis/shared/customCards/getHalfScriptedSentences";
import { isScriptedCustomCard } from "@aegis/shared/customCards/isScriptedCustomCard";
import { readCustomScriptText } from "@aegis/shared/customCards/script/readCustomScriptText";

type Params = { cards: readonly CustomSetCard[]; setCode: string; customBuild: CustomBuildReference };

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
