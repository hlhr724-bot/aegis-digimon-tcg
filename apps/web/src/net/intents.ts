import type { AssemblyPlan, AttackTarget, DecisionResponse, DigiXrosPlan } from "@aegis/shared";
import type { InputSource } from "@aegis/shared/protocol/InputSource";
import { sendIntent, type AegisRoom } from "./client";

/**
 * Typed wrappers around the intent protocol (ARCHITECTURE.md section 2,
 * net/intents.ts). UI handlers call these instead of sending raw messages, so a
 * protocol change is a compile error here.
 */
export const intents = {
  ready: (room: AegisRoom) => sendIntent(room, { type: "ready" }),
  mulligan: (room: AegisRoom, keep: boolean) => sendIntent(room, { type: "mulligan", keep }),

  playCard: (
    room: AegisRoom,
    instanceId: string,
    targetSlot?: number,
    digiXros?: DigiXrosPlan,
    assembly?: AssemblyPlan,
    useAs?: "digimon" | "option",
  ) => sendIntent(room, { type: "playCard", instanceId, targetSlot, digiXros, assembly, useAs }),
  linkCard: (room: AegisRoom, instanceId: string, targetPermanentId: string) =>
    sendIntent(room, { type: "linkCard", instanceId, targetPermanentId }),
  digivolve: (
    room: AegisRoom,
    permanentId: string,
    instanceId: string,
    useAlternateCost?: boolean,
    alternateRequirementIndex?: number,
  ) => sendIntent(room, { type: "digivolve", permanentId, instanceId, useAlternateCost, alternateRequirementIndex }),
  dnaDigivolve: (room: AegisRoom, materialPermanentIds: string[], instanceId: string) =>
    sendIntent(room, { type: "dnaDigivolve", materialPermanentIds, instanceId }),
  appFusion: (room: AegisRoom, permanentId: string, instanceId: string, linkedInstanceId: string) =>
    sendIntent(room, { type: "appFusion", permanentId, instanceId, linkedInstanceId }),
  hatchEgg: (room: AegisRoom) => sendIntent(room, { type: "hatchEgg" }),
  showNothingToDoPrompts: (room: AegisRoom, show: boolean) =>
    sendIntent(room, { type: "showNothingToDoPrompts", show }),
  moveFromBreeding: (room: AegisRoom, permanentId: string) =>
    sendIntent(room, { type: "moveFromBreeding", permanentId }),
  activateEffect: (room: AegisRoom, sourceInstanceId: string, effectKey: string) =>
    sendIntent(room, { type: "activateEffect", sourceInstanceId, effectKey }),
  endPhase: (room: AegisRoom, source?: InputSource) => sendIntent(room, { type: "endPhase", source }),

  attack: (room: AegisRoom, attackerPermanentId: string, target: AttackTarget, vortex?: boolean) =>
    sendIntent(room, { type: "attack", attackerPermanentId, target, vortex }),
  declareBlock: (room: AegisRoom, blockerPermanentId: string) =>
    sendIntent(room, { type: "declareBlock", blockerPermanentId }),
  declineBlock: (room: AegisRoom) => sendIntent(room, { type: "declineBlock" }),

  respondCounter: (room: AegisRoom, sourceInstanceId?: string, effectKey?: string) =>
    sendIntent(room, { type: "respondCounter", sourceInstanceId, effectKey }),

  respondAlliance: (room: AegisRoom, allyPermanentId?: string) =>
    sendIntent(room, { type: "respondAlliance", allyPermanentId }),
  respondEvade: (room: AegisRoom, permanentId: string, accept: boolean) =>
    sendIntent(room, { type: "respondEvade", permanentId, accept }),
  respondBarrier: (room: AegisRoom, permanentId: string, accept: boolean) =>
    sendIntent(room, { type: "respondBarrier", permanentId, accept }),

  respondDecision: (room: AegisRoom, decisionId: string, response: DecisionResponse) =>
    sendIntent(room, { type: "respondDecision", decisionId, response }),

  surrender: (room: AegisRoom) => sendIntent(room, { type: "surrender" }),
} as const;
