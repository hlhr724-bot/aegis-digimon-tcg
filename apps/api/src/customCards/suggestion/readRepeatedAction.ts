import type { ClauseTemplate } from "#api/customCards/suggestion/ClauseTemplate";
import type { BodyActions } from "#api/customCards/suggestion/findBodyActions";
import { getPlacedOptionFilter } from "#api/customCards/suggestion/getPlacedOptionFilter";
import { sliceClauseTemplate } from "#api/customCards/suggestion/sliceClauseTemplate";

type Params = { clause: ClauseTemplate; read: (base: ClauseTemplate) => BodyActions | undefined };
const repeat =
  /^activate the effect below[.:]then,for every # placed\[\*\]s? ?in your battle area,activate it again[.:][・-] ?/;

export function readRepeatedAction({ clause, read }: Params): BodyActions | undefined {
  const header = repeat.exec(clause.template);
  const [per, name] = clause.values;
  if (!header || typeof per !== "number" || per < 1 || typeof name !== "string" || !name) {
    return undefined;
  }
  const base = read(sliceClauseTemplate({ clause, start: header[0].length }));
  const [action] = base?.actions ?? [];
  if (
    !base ||
    !action ||
    base.actions.length !== 1 ||
    action.cost ||
    action.condition ||
    action.scaling ||
    action.optional ||
    action.kind !== "Delete"
  ) {
    return undefined;
  }
  const filter = { ...getPlacedOptionFilter(name), controller: "mine" as const, zone: "battleArea" as const };
  return {
    ...base,
    actions: [
      action,
      { kind: "RepeatPerCount", countSource: "youHave", countScaling: { unit: "cards", per, filter }, action },
    ],
  };
}
