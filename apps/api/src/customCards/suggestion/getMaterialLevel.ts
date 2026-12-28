import type { PrintedMaterial } from "#api/customCards/suggestion/PrintedMaterial";

const levelFields = { eq: "level", lte: "levelMax", gte: "levelMin" } as const;

export function getMaterialLevel({
  level,
}: PrintedMaterial): Partial<Record<(typeof levelFields)[keyof typeof levelFields], number>> {
  return level ? { [levelFields[level.op]]: level.value } : {};
}
