type Fields = Readonly<Record<string, unknown>>;

const seatByCondition: Readonly<Record<string, string>> = {
  youHave: "mine",
  youHaveNone: "mine",
  opponentHas: "opponent",
  opponentHasNone: "opponent",
};
const zoneByCondition: Readonly<Record<string, Fields>> = {
  handAtMost: { zone: "hand", op: "lte" },
  handAtLeast: { zone: "hand", op: "gte" },
  securityAtMost: { zone: "security", op: "lte" },
  securityAtLeast: { zone: "security", op: "gte" },
};

export function unifyCondition(condition: Fields): Fields {
  const kind = String(condition.kind);
  const seat = seatByCondition[kind];
  const zone = zoneByCondition[kind];
  if (seat !== undefined && isFields(condition.filter)) {
    return unifyOwned({ condition, filter: condition.filter, seat });
  }
  if (zone !== undefined) {
    const { controller, ...others } = condition;
    return { ...others, kind: "zoneCount", seat: controller ?? "mine", ...zone };
  }
  if (kind === "permanentCount" && isFields(condition.filter)) {
    const { seat: owner = "mine", ...others } = condition;
    return { ...others, seat: owner, filter: { ...condition.filter, controller: owner } };
  }
  if (kind === "zoneCount" && condition.zone === "battleArea" && isTamerOnly(condition.filter)) {
    const { zone: _, ...others } = condition;
    return unifyCondition({ ...others, kind: "permanentCount" });
  }
  if (kind === "allOf" && Array.isArray(condition.conditions)) {
    return unifyExactCount(condition.conditions) ?? condition;
  }
  if (kind === "selfColorCount") {
    return { op: "gte", ...condition };
  }
  if ((kind === "memoryAtMost" || kind === "memoryAtLeast") && condition.controller === "mine") {
    const { controller: _, ...others } = condition;
    return others;
  }
  return condition;
}

type OwnedParams = { condition: Fields; filter: Fields; seat: string };

function unifyOwned({ condition, filter, seat }: OwnedParams): Fields {
  const { zone, countMax, ...others } = filter;
  const owned = { controller: seat, ...others, ...(zone !== "battleArea" && zone !== undefined && { zone }) };
  if (condition.kind === "youHave" && countMax !== undefined && zone === undefined) {
    return { kind: "permanentCount", seat, op: "lte", value: countMax, filter: owned };
  }
  const { countMin, ...unified } = condition;
  return {
    ...unified,
    filter: { ...owned, ...(countMax !== undefined && { countMax }) },
    ...(countMin !== undefined && countMin !== 1 && { countMin }),
  };
}

function unifyExactCount([first, second, ...others]: readonly unknown[]): Fields | undefined {
  if (others.length > 0 || !isFields(first) || !isFields(second)) {
    return undefined;
  }
  const isBounded = first.kind === "zoneCount" && [first.op, second.op].sort().join() === "gte,lte";
  const exact = { ...first, op: "eq" };
  return isBounded && JSON.stringify(exact) === JSON.stringify({ ...second, op: "eq" }) ? exact : undefined;
}

function isTamerOnly(filter: unknown): boolean {
  return JSON.stringify(filter) === '{"kind":["Tamer"]}';
}

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
