import type { CompiledCard } from "@aegis/shared/effects/ir/card";

export interface ResolvedCustomKeyword {
  token: string;
  text: string;
}

type Keywords = ReadonlyMap<string, ResolvedCustomKeyword>;
type JsonObject = Record<string, unknown>;
type Params = { script: CompiledCard; keywords: Keywords };
type ValueParams = { value: unknown; keywords: Keywords };
type NameParams = { name: unknown; keywords: Keywords };
type NodeParams = { node: JsonObject; keywords: Keywords };

function getKeyword({ name, keywords }: NameParams): ResolvedCustomKeyword {
  const keyword = keywords.get(String(name));
  if (keyword === undefined) {
    throw new Error(`Unknown custom keyword: ${String(name)}`);
  }
  return keyword;
}

function listKeywords({ value, keywords }: ValueParams): ResolvedCustomKeyword[] {
  return Array.isArray(value) ? value.map((name) => getKeyword({ name, keywords })) : [];
}

function resolvePrintedKeywords({ node, keywords }: NodeParams): JsonObject {
  const { customKeywords, ...effect } = node;
  const printed = listKeywords({ value: customKeywords, keywords });
  const gains = printed.map(({ token }) => ({
    kind: "GainKeyword",
    target: { filter: { isSelfRef: true }, isSelf: true, count: 1 },
    keyword: { keyword: token },
    duration: "permanent",
  }));
  return {
    description: printed.map(({ text }) => text).join(" "),
    ...effect,
    actions: [...gains, ...(effect.actions as unknown[])],
  };
}

function resolveFilter({ node, keywords }: NodeParams): JsonObject {
  const { customKeywords, excludeCustomKeywords, ...filter } = node;
  const addTokens = (key: string, value: unknown) => {
    const tokens = listKeywords({ value, keywords }).map(({ token }) => token);
    return tokens.length === 0 ? {} : { [key]: [...((filter[key] as unknown[] | undefined) ?? []), ...tokens] };
  };
  return {
    ...filter,
    ...addTokens("keywords", customKeywords),
    ...addTokens("excludeKeywords", excludeCustomKeywords),
  };
}

function resolveNode({ node, keywords }: NodeParams): JsonObject {
  if (node.kind === "GainCustomKeyword") {
    const { customKeyword, ...action } = node;
    return {
      ...action,
      kind: "GainKeyword",
      keyword: { keyword: getKeyword({ name: customKeyword, keywords }).token },
    };
  }
  if (node.kind === "selfHasCustomKeyword") {
    const { customKeyword, ...condition } = node;
    return { ...condition, kind: "selfHasKeyword", keyword: getKeyword({ name: customKeyword, keywords }).token };
  }
  if (node.customKeywords === undefined && node.excludeCustomKeywords === undefined) {
    return node;
  }
  return node.trigger === undefined ? resolveFilter({ node, keywords }) : resolvePrintedKeywords({ node, keywords });
}

function resolveValue({ value, keywords }: ValueParams): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => resolveValue({ value: entry, keywords }));
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const entries = Object.entries(value).map(([key, entry]) => [key, resolveValue({ value: entry, keywords })]);
  return resolveNode({ node: Object.fromEntries(entries) as JsonObject, keywords });
}

export function resolveCustomKeywords({ script, keywords }: Params): CompiledCard {
  return resolveValue({ value: script, keywords }) as CompiledCard;
}
