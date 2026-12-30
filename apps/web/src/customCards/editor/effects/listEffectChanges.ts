import type { ScriptPlace } from "@aegis/shared/customCards/script/listScriptPlaces";
import { ScriptPlaceKind } from "@aegis/shared/customCards/script/ScriptPlaceKind";
import type { CardEffect } from "@aegis/shared/effects/ir/card";
import type { EffectTrigger } from "@aegis/shared/effects/ir/triggers";
import { conditionParts } from "@/customCards/editor/effects/conditionParts";
import { costParts } from "@/customCards/editor/effects/costParts";
import type { PartChange } from "@/customCards/editor/effects/PartChange";

type EffectPlace = { place: ScriptPlace; effect: CardEffect };
type Params = EffectPlace & { keywordName?: string };

const CONTINUOUS_TRIGGERS: ReadonlySet<EffectTrigger> = new Set([
  "Static",
  "Rule",
  "YourTurn",
  "OpponentsTurn",
  "AllTurns",
]);
const EVENT_ACTIONS: ReadonlySet<unknown> = new Set(["SubTrigger", "Replacement"]);

function canBeActivated({ place, effect }: EffectPlace): boolean {
  if (!CONTINUOUS_TRIGGERS.has(effect.trigger)) {
    return true;
  }
  return (
    place.kind === ScriptPlaceKind.ACTION.value &&
    (EVENT_ACTIONS.has(place.node.value.kind) || EVENT_ACTIONS.has(place.owner?.value.kind))
  );
}

export function listEffectChanges({ place, effect, keywordName }: Params): PartChange[] {
  const { path, value } = place.node;
  const isEffect = place.kind === ScriptPlaceKind.EFFECT.value;
  const isActivated = canBeActivated({ place, effect });
  const canLimit = isActivated || effect.actions.some(({ kind }) => EVENT_ACTIONS.has(kind));
  const hasEarlierAction = !isEffect && path.at(-1) !== 0;
  return [
    ...(isEffect && canLimit && value.frequency === undefined
      ? [
          {
            value: "frequency",
            labelKey: "customCards.editor.part.limit" as const,
            path,
            changes: { frequency: "OncePerTurn" },
            readKey: "frequency",
          },
        ]
      : []),
    ...(isActivated && value.optional !== true
      ? [
          {
            value: "optional",
            labelKey: "customCards.editor.part.optional" as const,
            path,
            changes: { optional: true },
            readKey: "optional",
          },
        ]
      : []),
    ...(value.condition === undefined ? conditionParts : [])
      .filter(({ followsAction }) => !followsAction || hasEarlierAction)
      .map(({ value: name, labelKey, condition }) => ({
        value: name,
        labelKey,
        path,
        changes: { condition },
        readKey: "condition",
      })),
    ...(value.condition === undefined && keywordName !== undefined
      ? [
          {
            value: "selfCustomKeyword",
            labelKey: "customCards.editor.part.selfKeyword" as const,
            path,
            changes: { condition: { kind: "selfHasCustomKeyword", customKeyword: keywordName } },
            readKey: "condition",
          },
        ]
      : []),
    ...(isActivated && value.cost === undefined ? costParts : []).map(({ value: name, labelKey, cost }) => ({
      value: name,
      labelKey,
      path,
      changes: isEffect ? { cost: { ...cost, optional: true } } : { cost, optional: true, abortOnDecline: true },
      readKey: "cost",
    })),
  ];
}
