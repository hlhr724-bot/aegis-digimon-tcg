import { getCardDisplayId } from "@/customCards/getCardDisplayId";
type Params = { cardId: string };

export function DecisionCardNumber({ cardId }: Params) {
  return <span className="decision-overlay__candidate-id">{getCardDisplayId(cardId)}</span>;
}
