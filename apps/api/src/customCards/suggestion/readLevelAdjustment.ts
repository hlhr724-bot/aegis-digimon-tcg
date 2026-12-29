import type { Action } from "@aegis/shared/effects/ir/actions/action";
import type { Filter } from "@aegis/shared/effects/ir/filters/filter";
import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import type { BodyActions } from "#api/customCards/suggestion/findBodyActions";
import { getPlacedOptionFilter } from "#api/customCards/suggestion/getPlacedOptionFilter";
import { sliceClauseTemplate } from "#api/customCards/suggestion/sliceClauseTemplate";

type Params = { clause: ClauseTemplate; read: (base: ClauseTemplate) => BodyActions | undefined };

const each = /\.for each placed\[\*\]s? ?in your battle area,add # to this effect's level maximum$/;
const threshold = /\.if your battle area has # or more placed\[\*\]s?,add # to this effect's level maximum$/;

export function readLevelAdjustment({ clause, read }: Params): BodyActions | undefined {
  const repeated = each.exec(clause.template);
  const suffix = repeated ?? threshold.exec(clause.template);
  if (!suffix) {
    return undefined;
  }
  const name = clause.values.at(-2);
  const amount = clause.values.at(-1);
  if (typeof name !== "string" || !name || typeof amount !== "number" || amount < 1) {
    return undefined;
  }
  const base = read(sliceClauseTemplate({ clause, start: 0, end: suffix.index }));
  const [action] = base?.actions ?? [];
  if (!base || base.actions.length !== 1 || (action?.kind !== "Delete" && action?.kind !== "PlayWithoutCost")) {
    return undefined;
  }
  const comparison = action.target.filter.levelComparison;
  if (comparison?.op !== "lte" || comparison.value === undefined || comparison.scaling || action.condition) {
    return undefined;
  }
  const filter: Filter = { ...getPlacedOptionFilter(name), controller: "mine", zone: "battleArea" };
  const withLimit = (levelComparison: Filter["levelComparison"]): Action => ({
    ...action,
    target: { ...action.target, filter: { ...action.target.filter, levelComparison } },
  });
  if (repeated) {
    if (amount !== 1) {
      return undefined;
    }
    const adjusted = withLimit({ ...comparison, scaling: { unit: "cards", per: 1, filter } });
    return { ...base, actions: [adjusted] };
  }
  const count = clause.values.at(-3);
  if (typeof count !== "number" || count < 1) {
    return undefined;
  }
  const adjusted = withLimit({ ...comparison, value: comparison.value + amount });
  return {
    ...base,
    actions: [
      {
        kind: "ConditionalBranch",
        condition: { kind: "youHave", count, filter },
        ifTrue: [adjusted],
        ifFalse: [action],
      },
    ],
  };
}
