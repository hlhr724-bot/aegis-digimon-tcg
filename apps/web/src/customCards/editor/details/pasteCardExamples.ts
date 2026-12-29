import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import { parseCommunityCardText } from "@aegis/shared/customCards/import/parseCommunityCardText";
import { CardKind } from "@aegis/shared/schema/enums";
import type { pastedFieldKeys } from "@/customCards/editor/details/pastedFieldKeys";

type ExampleToken = { text: string; field?: keyof typeof pastedFieldKeys };
type ExampleKind = "Digimon" | "Option" | "Tamer";
type ExampleParams = { kind: ExampleKind; lines: readonly (readonly ExampleToken[])[] };
type PasteCardExample = ExampleParams & { text: string; facts: CustomCardFacts };

const SPACE: ExampleToken = { text: " " };
const DIVIDER: ExampleToken = { text: " | " };

function buildExample({ kind, lines }: ExampleParams): PasteCardExample {
  const text = lines.map((tokens) => tokens.map((token) => token.text).join("")).join("\n");
  const facts = {
    name: "",
    kind: CardKind[kind],
    colors: [],
    evoCosts: [],
    attributes: [],
    types: [],
    ...parseCommunityCardText(text)?.facts,
  };
  return { kind, lines, text, facts };
}

export const pasteCardExamples: Readonly<Record<ExampleKind, PasteCardExample>> = {
  Digimon: buildExample({
    kind: "Digimon",
    lines: [
      [
        { text: "(3)", field: "playCost" },
        { text: "🟡", field: "colors" },
        SPACE,
        { text: "Lexamon", field: "name" },
        SPACE,
        { text: "2000", field: "dp" },
      ],
      [{ text: "0🟡", field: "evoCosts" }],
      [
        { text: "Lv. 3", field: "level" },
        SPACE,
        { text: "Rookie", field: "form" },
        DIVIDER,
        { text: "Data", field: "attributes" },
        DIVIDER,
        { text: "Fairy", field: "types" },
      ],
      [{ text: "[On Play] <Draw 1> (Draw 1 card from your deck.)", field: "effectText" }],
      [],
      [{ text: "Inherited Effect:" }],
      [{ text: "[Your Turn] This Digimon gets +1000 DP.", field: "inheritedEffectText" }],
    ],
  }),
  Option: buildExample({
    kind: "Option",
    lines: [
      [
        { text: "(2)", field: "playCost" },
        { text: "🔵", field: "colors" },
        SPACE,
        { text: "Lantern Drift", field: "name" },
      ],
      [{ text: "Harbor Watch", field: "types" }],
      [],
      [{ text: "[Main] <Draw 2> (Draw 2 cards from your deck.)", field: "effectText" }],
      [],
      [{ text: "Security Effect:" }],
      [{ text: "[Security] Add this card to the hand.", field: "securityEffectText" }],
    ],
  }),
  Tamer: buildExample({
    kind: "Tamer",
    lines: [
      [
        { text: "(3)", field: "playCost" },
        { text: "🔴", field: "colors" },
        SPACE,
        { text: "Juno Vale", field: "name" },
      ],
      [{ text: "Harbor Watch", field: "types" }],
      [],
      [
        {
          text: "[Start of Your Turn] If you have 2 or less memory, set it to 3.",
          field: "effectText",
        },
      ],
      [],
      [{ text: "Security Effect:" }],
      [{ text: "[Security] Play this card without paying the cost.", field: "securityEffectText" }],
    ],
  }),
};
