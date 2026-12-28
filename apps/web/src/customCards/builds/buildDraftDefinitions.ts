import { buildCustomCardDefinition } from "@aegis/shared/customCards/buildCustomCardDefinition";
import type { CustomCardDefinition } from "@aegis/shared/customCards/CustomCardDefinition";
import { getHalfScriptedSentences } from "@aegis/shared/customCards/getHalfScriptedSentences";
import { isScriptedCustomCard } from "@aegis/shared/customCards/isScriptedCustomCard";
import { readCustomScriptText } from "@aegis/shared/customCards/script/readCustomScriptText";
import { draftBuildNumber } from "@/customCards/builds/draftBuildNumber";
import type { CustomSetDraft } from "@/customCards/builds/CustomSetDraft";

export function buildDraftDefinitions({ setId, setCode, cards }: CustomSetDraft): CustomCardDefinition[] {
  return cards.map(({ cardNumber, facts, faceImageHash, script, scriptProblems }) =>
    buildCustomCardDefinition({
      facts,
      identity: {
        setId,
        build: draftBuildNumber,
        cardNumber,
        setCode,
        isScripted: isScriptedCustomCard({ facts, script, scriptProblems }),
        faceImageHash: faceImageHash ?? "",
        ...getHalfScriptedSentences({
          texts: facts,
          script: readCustomScriptText(script),
        }),
      },
    }),
  );
}
