// Effect IR: the declarative model produced by runtime effect records and
// consumed by the runtime interpreter (apps/api/src/engine/effects/interpreter.ts).
export {
  compiledEffects,
  getCompiledCard,
  appFusionCostFor,
  digivolutionRequirementsFor,
  tamerOntoDigivolveSpec,
  tamerOntoDigivolveLevel,
  ALTERNATE_DIGIVOLUTION_OVERRIDES,
  dnaDigivolutionRequirementsFor,
  DNA_DIGIVOLUTION_REQUIREMENT_OVERRIDES,
  baseGrantedDigivolveFor,
  BASE_GRANTED_DIGIVOLVE,
  digiXrosRequirementFor,
  DIGIXROS_REQUIREMENT_OVERRIDES,
  digiXrosTrashNameAllowanceFor,
  digiXrosAllowsTrashWithoutCostFor,
  digiXrosRequiresPreparationFor,
  DIGIXROS_TRASH_NAME_ALLOWANCES,
  assemblyRequirementFor,
} from "./data.js";
export type { TamerOntoDigivolveSpec } from "./readTamerOntoDigivolveSpec.js";
export { assemblyMaterialLevels } from "./assemblyMaterialLevels.js";
export { canAssignDistinctColors, filterToDistinctColors } from "./differentColors.js";
export { digiXrosSlotMatches } from "./digiXrosSlotMatch.js";
export type { DigiXrosSlotMatchers, DigiXrosNameOrTraitRef } from "./digiXrosSlotMatch.js";
export type * from "./ir/actions/action.js";
export type * from "./ir/actions/base.js";
export type * from "./ir/actions/board.js";
export type * from "./ir/actions/branching.js";
export type * from "./ir/actions/combat.js";
export type * from "./ir/actions/digivolve.js";
export type * from "./ir/actions/dnaFusion.js";
export type * from "./ir/actions/meta.js";
export type * from "./ir/actions/play.js";
export type * from "./ir/actions/removal.js";
export type * from "./ir/actions/replacement.js";
export type * from "./ir/actions/resources.js";
export type * from "./ir/actions/restrictions.js";
export type * from "./ir/actions/reveal.js";
export type * from "./ir/actions/security.js";
export type * from "./ir/actions/statics.js";
export type * from "./ir/actions/subTrigger.js";
export type * from "./ir/actions/xrosLink.js";
export type * from "./ir/card.js";
export type * from "./ir/durations.js";
export type * from "./ir/filters/boardPredicates.js";
export type * from "./ir/filters/cardPredicates.js";
export type * from "./ir/filters/compilerAliases.js";
export type * from "./ir/filters/contextPredicates.js";
export type * from "./ir/filters/dp.js";
export type * from "./ir/filters/filter.js";
export type * from "./ir/filters/zones.js";
export { KEYWORDS } from "./ir/keywords.js";
export type * from "./ir/keywords.js";
export type * from "./ir/predicates/conditions.js";
export type * from "./ir/predicates/costs.js";
export type * from "./ir/predicates/scaling.js";
export { digivolutionRequirementHasSideEffect } from "./ir/requirements/digivolve.js";
export type * from "./ir/requirements/digivolve.js";
export type * from "./ir/requirements/fusion.js";
export type * from "./ir/requirements/xrosLink.js";
export type * from "./ir/triggers.js";
export {
  CONTINUOUS_TRIGGERS,
  PRINTED_TIMING_LABELS,
  printedClauseForEffect,
  printedClauseForWatcher,
  printedClausesForTrigger,
  printedModalBullets,
  printedModalPreamble,
  rawHints,
  splitPrintedClauses,
  isInsidePrintedQuote,
  isPrintedTimingReference,
  canonicalTimingLabel,
  printedTimingLabelPattern,
} from "./printedClauses.js";
export type { PrintedClause } from "./printedClauses.js";
