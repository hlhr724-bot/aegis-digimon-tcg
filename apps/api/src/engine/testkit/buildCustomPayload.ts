import { buildCustomCardDefinition } from "@aegis/shared/customCards/buildCustomCardDefinition";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomBuildKind } from "@aegis/shared/customCards/CustomBuildKind";
import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { getHalfScriptedSentences } from "@aegis/shared/customCards/getHalfScriptedSentences";
import { hasCustomScriptForTexts } from "@aegis/shared/customCards/hasCustomScriptForTexts";
import type { CompiledCard } from "@aegis/shared/effects/ir/card";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";

type CustomCardSpec = {
  facts?: Partial<CustomCardFacts>;
  effects?: unknown[];
  printedOnly?: string[];
  requirements?: Pick<
    CompiledCard,
    "dnaDigivolveRequirement" | "baseGrantedDigivolve" | "digiXrosRequirement" | "assemblyRequirement"
  >;
};
type Params = { setId?: string; build?: number; cards: CustomCardSpec[]; keywords?: CustomBuildPayload["keywords"] };

export function buildCustomPayload({ setId = "TESTSET2", build = 1, cards, keywords }: Params): CustomBuildPayload {
  return {
    setId,
    build,
    kind: CustomBuildKind.PREVIEW.value,
    version: null,
    setCode: "TST",
    name: "Test set",
    authorName: "Author",
    showcaseDecks: [],
    byteSize: 0,
    ...(keywords && { keywords }),
    cards: cards.map(({ facts, effects, printedOnly, requirements }, index) => {
      const compiled =
        effects === undefined
          ? null
          : ({
              coverage: "full",
              residual: [],
              effects,
              ...requirements,
              ...(printedOnly && { printedOnly }),
            } as unknown as CompiledCard);
      return {
        definition: buildCustomCardDefinition({
          facts: {
            name: `Custom ${index + 1}`,
            kind: CardKind.Digimon,
            colors: [CardColor.Red],
            level: 3,
            playCost: 3,
            dp: 3000,
            evoCosts: [],
            attributes: [],
            types: [],
            ...facts,
          },
          identity: {
            setId,
            build,
            cardNumber: index + 1,
            setCode: "TST",
            isScripted: hasCustomScriptForTexts({ texts: facts ?? {}, script: compiled }),
            faceImageHash: "0".repeat(64),
            ...getHalfScriptedSentences({ texts: facts ?? {}, script: compiled }),
          },
        }),
        compiled,
      };
    }),
  };
}
