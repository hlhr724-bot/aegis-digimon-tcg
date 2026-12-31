import { readAssemblyLevelRule } from "#shared/effects/readAssemblyLevelRule";

/**
 * Levels a trash card may count as when it fills an Assembly slot. EX9-062 SkullGreymon prints
 * "This card is also treated as level 4 for [Kimeramon]'s assembly": an extra permission for that
 * recipe only, so its catalog level stays 5 everywhere else.
 */
export function assemblyMaterialLevels(
  material: { effectText?: string; level?: number },
  destination?: { nameEn: string },
): (number | undefined)[] {
  const rule = readAssemblyLevelRule(material.effectText ?? "");
  return rule !== undefined && rule.assembledName === destination?.nameEn
    ? [material.level, rule.level]
    : [material.level];
}
