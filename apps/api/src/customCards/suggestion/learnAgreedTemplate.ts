import { addToGroup } from "#api/customCards/suggestion/addToGroup";
import { getScriptShape } from "#api/customCards/suggestion/getScriptShape";
import { groupBy } from "#api/customCards/suggestion/groupBy";
import { learnClauseTemplate } from "#api/customCards/suggestion/learnClauseTemplate";
import type { ClauseObservation, LearnedTemplate } from "#api/customCards/suggestion/LearnedTemplate";
import { listScriptRules } from "#api/customCards/suggestion/listScriptRules";

type Params = { observations: readonly ClauseObservation[]; sourcesMin: number; agreementMin: number };

export function learnAgreedTemplate({ observations, ...limits }: Params): LearnedTemplate | undefined {
  const agreeing = findAgreeing({ observations, ...limits });
  if (agreeing !== undefined) {
    return learnClauseTemplate(agreeing);
  }
  const byValues = groupBy(observations, ({ values }) => JSON.stringify(values).toLowerCase());
  const agreeingByValues = byValues.flatMap((group) => findAgreeing({ observations: group, ...limits }) ?? []);
  return agreeingByValues.length > 0 ? { ...learnClauseTemplate(agreeingByValues), bindings: undefined } : undefined;
}

function findAgreeing({ observations, sourcesMin, agreementMin }: Params): ClauseObservation[] | undefined {
  const groups = new Map<string, ClauseObservation[]>();
  for (const observation of observations) {
    addToGroup({ groups, key: getScriptShape(listScriptRules(observation.piece)), item: observation });
  }
  return [...groups.values()].find(
    ({ length }) => length >= sourcesMin && length >= observations.length * agreementMin,
  );
}
