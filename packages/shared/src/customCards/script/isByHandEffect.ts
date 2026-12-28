import type { CardEffect } from "#shared/effects/ir/card";

export function isByHandEffect({ actions }: Pick<CardEffect, "actions">): boolean {
  return actions.some(({ kind }) => kind === "ResolveByHand");
}
