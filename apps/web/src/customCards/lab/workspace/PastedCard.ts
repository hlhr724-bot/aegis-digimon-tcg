import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";

export type PastedCard = {
  key: string;
  facts: Partial<CustomCardFacts>;
  completeFacts?: CustomCardFacts;
  missingFields: (keyof CustomCardFacts)[];
  unplacedLines: string[];
};
