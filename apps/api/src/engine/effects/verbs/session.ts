import { noteTargetOutcome } from "#api/engine/effects/verbs/noteTargetOutcome";
import { EffectTargetOutcomeKind } from "@aegis/shared/protocol/EffectTargetOutcomeKind";
import type { Primitives } from "../EffectContext.js";

import type { PrimitivesContext } from "./context.js";

/**
 * Effect-resolution bookkeeping: announcing an effect, and the stack recording
 * which seat and source is resolving.
 */

export function createSessionVerbs(pc: PrimitivesContext) {
  const {
    engine,
    access,
    continuous,
    effectSeatStack,
    effectSourceKindsStack,
    effectSourcePermanentIdStack,
    effectOriginStack,
    effectTargetsEmittedStack,
  } = pc;

  const announceEffect: Primitives["announceEffect"] = (ctx, effect) => {
    const announced = {
      seat: ctx.source.ownerSeat,
      sourceCardId: ctx.source.cardId,
      sourceInstanceId: ctx.source.instanceId,
      sourcePermanentId: ctx.source.permanent()?.permanentId,
      effectKey: effect.effectKey,
      description: effect.description,
      ...(effect.effectTextPart !== undefined ? { effectTextPart: effect.effectTextPart } : {}),
      timing: effect.timing,
      ...(effect.beforeRemoval === true ? { beforeRemoval: true } : {}),
      ...(effect.isInherited === true ? { isInherited: true } : {}),
      ...(engine.inSecurityCheck?.() === true ? { duringSecurityCheck: true } : {}),
    };
    engine.emit({
      kind: "effectTriggered",
      ...announced,
      ...(effect.activatedBy !== undefined ? { activatedBy: effect.activatedBy } : {}),
    });
    return (protection) =>
      engine.emit({ kind: "effectResolved", ...announced, ...(protection === undefined ? {} : { protection }) });
  };
  const noteProtectedTarget: Primitives["noteProtectedTarget"] = (permanentId) =>
    noteTargetOutcome({ pc, permanentId, result: { kind: EffectTargetOutcomeKind.PROTECTED.value } });
  const announceEffectOption: Primitives["announceEffectOption"] = (ctx, clause, options) => {
    engine.emit({
      kind: "effectOptionChosen",
      seat: ctx.source.ownerSeat,
      sourceCardId: ctx.source.cardId,
      sourceInstanceId: ctx.source.instanceId,
      sourcePermanentId: ctx.source.permanent()?.permanentId,
      timing: ctx.activeTiming,
      ...(ctx.activeEffectIsInherited === true ? { isInherited: true } : {}),
      clause,
      ...options,
    });
  };
  const announceEffectClauseAdvanced: Primitives["announceEffectClauseAdvanced"] = (ctx, clause) => {
    engine.emit({
      kind: "effectClauseAdvanced",
      ...(ctx.activeEffectKey !== undefined ? { effectKey: ctx.activeEffectKey } : {}),
      seat: ctx.source.ownerSeat,
      sourceCardId: ctx.source.cardId,
      sourceInstanceId: ctx.source.instanceId,
      sourcePermanentId: ctx.source.permanent()?.permanentId,
      timing: ctx.activeTiming,
      ...(ctx.activeEffectIsInherited === true ? { isInherited: true } : {}),
      clause,
    });
  };
  const enterEffectResolution: Primitives["enterEffectResolution"] = (
    seat,
    sourceKinds = [],
    sourcePermanentId,
    origin,
  ) => {
    effectSeatStack.push(seat);
    effectSourceKindsStack.push(sourceKinds);
    effectSourcePermanentIdStack.push(sourcePermanentId);
    effectOriginStack.push(origin);
    effectTargetsEmittedStack.push(new Set());
    engine.beginEffectBody?.();
  };
  const leaveEffectResolution: Primitives["leaveEffectResolution"] = () => {
    effectSeatStack.pop();
    effectSourceKindsStack.pop();
    effectSourcePermanentIdStack.pop();
    effectOriginStack.pop();
    effectTargetsEmittedStack.pop();
    engine.finishEffectBody?.();
  };
  const getResolvingLeaveCause: Primitives["getResolvingLeaveCause"] = () => {
    const sourcePermanentId = effectSourcePermanentIdStack.at(-1);
    const origin = effectOriginStack.at(-1);
    const sourceCardId =
      origin?.sourceCardId ??
      (sourcePermanentId === undefined ? undefined : access.permanentById(sourcePermanentId)?.topCard?.cardId);
    if (sourceCardId === undefined) {
      return undefined;
    }
    return { ...origin, sourceCardId, ...(sourcePermanentId === undefined ? {} : { sourcePermanentId }) };
  };
  const resolvingEffectSourceKinds: Primitives["resolvingEffectSourceKinds"] = () => effectSourceKindsStack.at(-1);
  const restrictSecurityAddsFromEffect: Primitives["restrictSecurityAddsFromEffect"] = (
    blockedEffectSeat,
    granterSeat,
    duration,
  ) => continuous.restrictSecurityAddsFromEffect(blockedEffectSeat, granterSeat, duration);

  // DigiXros material zone expansion ledger (EX4-062 / BT19-079 / BT19-087).
  // Keep every active grant instead of replacing the previous one: separate Tamers'
  // permissions are additive, and the play-card path consumes their union. The
  // activation turn snapshot lets the read side expire finite grants even when no
  // explicit turn-sweep callback is available on the optional primitives port.
  const reactivateOnPlay: Primitives["reactivateOnPlay"] = engine.reactivateOnPlay
    ? (permanentId, opts) => engine.reactivateOnPlay!(permanentId, opts)
    : undefined;

  return {
    announceEffect,
    noteProtectedTarget,
    announceEffectOption,
    announceEffectClauseAdvanced,
    enterEffectResolution,
    getResolvingLeaveCause,
    leaveEffectResolution,
    resolvingEffectSourceKinds,
    restrictSecurityAddsFromEffect,
    reactivateOnPlay,
  };
}
