import type { DerivedRule, DerivedRules } from "#api/customCards/suggestion/DerivedRules";

type Params = { derived: DerivedRules | undefined; path: string; value: unknown };

export function findDerivedRule({ derived, path, value }: Params): DerivedRule | undefined {
  return derived?.rules.find((rule) => "field" in rule && path.endsWith(rule.field) && rule.value === value);
}
