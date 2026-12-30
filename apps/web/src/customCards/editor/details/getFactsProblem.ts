import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { CustomCardFactsProblem } from "@aegis/shared/customCards/CustomCardFactsProblem";

type Params = { problems: readonly CustomCardFactsProblem[]; field: keyof CustomCardFacts; index?: number };

export function getFactsProblem({ problems, field, index }: Params): CustomCardFactsProblem | undefined {
  return problems.find(({ path }) => path[0] === field && (index === undefined || path[1] === index));
}
