import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";

export type PastedCard = {
  facts: Partial<CustomCardFacts>;
  completeFacts?: CustomCardFacts;
  missingFields: (keyof CustomCardFacts)[];
  unplacedLines: string[];
};
