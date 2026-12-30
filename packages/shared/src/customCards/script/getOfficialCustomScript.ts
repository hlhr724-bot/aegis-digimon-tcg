import { getAuthorScript, type AuthorScript } from "#shared/customCards/script/getAuthorScript";
import { validateCustomScript } from "#shared/customCards/script/validateCustomScript";
import {
  assemblyRequirementFor,
  baseGrantedDigivolveFor,
  compiledEffects,
  digiXrosRequirementFor,
  digivolutionRequirementsFor,
  dnaDigivolutionRequirementsFor,
} from "#shared/effects/data";

function getExpressibleRequirements(cardId: string): Partial<AuthorScript> {
  const requirements = Object.entries({
    assemblyRequirement: assemblyRequirementFor(cardId),
    baseGrantedDigivolve: baseGrantedDigivolveFor(cardId),
    digiXrosRequirement: digiXrosRequirementFor(cardId),
    digivolutionRequirement: digivolutionRequirementsFor(cardId),
    dnaDigivolveRequirement: dnaDigivolutionRequirementsFor(cardId),
  });
  return Object.fromEntries(
    requirements.filter(
      ([key, entries]) =>
        entries !== undefined && entries.length > 0 && validateCustomScript({ effects: [], [key]: entries }).isValid,
    ),
  );
}

export function getOfficialCustomScript(cardId: string): AuthorScript | undefined {
  const compiled = Object.hasOwn(compiledEffects, cardId) ? compiledEffects[cardId] : undefined;
  if (compiled === undefined) {
    return undefined;
  }
  return JSON.parse(
    JSON.stringify({ ...getAuthorScript(compiled), ...getExpressibleRequirements(cardId) }),
  ) as AuthorScript;
}
