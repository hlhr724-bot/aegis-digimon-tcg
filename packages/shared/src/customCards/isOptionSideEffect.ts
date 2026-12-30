import type { CardEffect } from "#shared/effects/ir/card";

export function isOptionSideEffect({ trigger, actions }: Pick<CardEffect, "trigger" | "actions">): boolean {
  return trigger === "Main" || (trigger === "Static" && actions.some(({ kind }) => kind === "WaiveColorRequirement"));
}
