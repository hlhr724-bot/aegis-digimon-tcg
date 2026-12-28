import { buildCustomCardDefinition } from "@aegis/shared/customCards/buildCustomCardDefinition";
import type { CustomCardDefinition } from "@aegis/shared/customCards/CustomCardDefinition";
import { isScriptedCustomCard } from "@aegis/shared/customCards/isScriptedCustomCard";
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
      },
    }),
  );
}
