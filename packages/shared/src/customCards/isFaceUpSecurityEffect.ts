import type { CardEffect } from "#shared/effects/ir/card";

export function isFaceUpSecurityEffect({ isSecurity, trigger }: Pick<CardEffect, "isSecurity" | "trigger">): boolean {
  return isSecurity === true && trigger !== "Security";
}
