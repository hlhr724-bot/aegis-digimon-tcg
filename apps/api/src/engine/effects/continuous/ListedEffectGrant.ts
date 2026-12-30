import type { CustomEffectGrant } from "#api/engine/effects/continuous/policies";

export type ListedEffectGrant = Omit<CustomEffectGrant, "grantId"> & Partial<Pick<CustomEffectGrant, "grantId">>;
