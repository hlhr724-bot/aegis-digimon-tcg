import type { LeafRole } from "#api/customCards/suggestion/LeafRole";

type Params = {
  path: string;
  value: unknown;
  kind: unknown;
  operation: unknown;
  source: unknown;
  mode: unknown;
  isTrashedFromStack: boolean;
};

const impliedKeys = /\/(?:per|floor|minimum|minAmount|stopAtLevel)$/;
const amountKeys = /\/(?:amount|value|reduceCost|costDelta|raise|base)$/;
const topCardPayments: ReadonlySet<unknown> = new Set([
  "securityToHand",
  "trashSecurityTop",
  "trashBottomFaceDownUnderTamer",
]);
const topCardOperations: ReadonlySet<unknown> = new Set(["trashTop", "toHand", "flipUp"]);

export function getLeafRole({ path, value, kind, operation, source, mode, isTrashedFromStack }: Params): LeafRole {
  if (typeof value === "string") {
    return "name";
  }
  if (path.endsWith("/floor") && mode === "set") {
    return "amount";
  }
  if (impliedKeys.test(path) || topCardPayments.has(kind)) {
    return "implied";
  }
  if (path.endsWith("/choose")) {
    return "choice";
  }
  if (isTrashedFromStack && path.endsWith("/count")) {
    return "stackedCards";
  }
  if (!amountKeys.test(path) || source === "hand") {
    return "count";
  }
  if (kind === "TrashDigivolution") {
    return "stackedCards";
  }
  return topCardOperations.has(operation) ? "implied" : "amount";
}
