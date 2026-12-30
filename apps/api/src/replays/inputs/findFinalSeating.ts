import type { Seat } from "@aegis/shared";
import type { ReplayInput } from "#api/replays/inputs/types";

type Params = { inputs: readonly ReplayInput[]; seat: Seat };
type Seating = Extract<ReplayInput, { kind: "seat" }>;

export function findFinalSeating({ inputs, seat }: Params): Seating | undefined {
  return inputs.findLast((input): input is Seating => input.kind === "seat" && input.seat === seat);
}
