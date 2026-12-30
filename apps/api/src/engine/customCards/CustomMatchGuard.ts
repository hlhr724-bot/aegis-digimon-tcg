import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { CustomMatchAborted } from "#api/engine/customCards/CustomMatchAborted";
import type { CustomMatchFailure } from "#api/engine/customCards/CustomMatchFailure";
import { CustomMatchFailureReason } from "#api/engine/customCards/CustomMatchFailureReason";
import { customMatchLimits } from "#api/engine/customCards/customMatchLimits";
import type { CustomMatchOptions } from "#api/engine/customCards/CustomMatchOptions";
import { OptionalActivationCancelled } from "#api/engine/effects/OptionalActivationCancelled";
import { engineMutationClock } from "#api/engine/mutationClock/engineMutationClock";
import { logError } from "#api/logger";

type GuardParams = { options: CustomMatchOptions; isMatchOver: () => boolean; endMatch: () => void };
type Frame = { cardId: string; isEffect: boolean };
type RunParams<Result> = Frame & { start: () => Promise<Result> };
type LimitParams = { reason: CustomMatchFailureReason; message: string };

export class CustomMatchGuard {
  failure: CustomMatchFailure | undefined;
  #params: GuardParams;
  #frames: Frame[] = [];
  #steps = 0;
  #effectDepth = 0;
  #isStopped = false;
  #isYielding = false;
  #resumedAt = performance.now();
  #latestCustomCardId: string | undefined;

  constructor(params: GuardParams) {
    this.#params = params;
  }

  get builds(): CustomMatchOptions["builds"] {
    return this.#params.options.builds.map(({ setId, build }) => ({ setId, build }));
  }

  get isYielding(): boolean {
    return this.#isYielding;
  }

  resetSteps(): void {
    this.#steps = 0;
    this.#resumedAt = performance.now();
    this.#latestCustomCardId = undefined;
  }

  countStep(): void {
    if (this.#isStopped) {
      throw new CustomMatchAborted();
    }
    this.#steps += 1;
    if (this.#steps > customMatchLimits.stepsPerInput) {
      this.#exceedLimit({
        reason: CustomMatchFailureReason.STEP_BUDGET.value,
        message: `More than ${customMatchLimits.stepsPerInput} effect steps ran without a player input`,
      });
    }
  }

  run<Result>({ cardId, isEffect, start }: RunParams<Result>): Promise<Result> {
    const frame: Frame = { cardId, isEffect };
    this.#enter(frame);
    let result: Promise<Result>;
    try {
      this.countStep();
      if (this.#effectDepth > customMatchLimits.effectDepth) {
        this.#exceedLimit({
          reason: CustomMatchFailureReason.RECURSION_DEPTH.value,
          message: `More than ${customMatchLimits.effectDepth} effects were nested inside each other`,
        });
      }
      result = this.#shouldYield() ? this.#yieldThread().then(start) : start();
    } catch (error) {
      result = Promise.reject(error);
    }
    result.then(
      () => this.#leave(frame),
      (error: unknown) => {
        if (!(error instanceof OptionalActivationCancelled)) {
          this.fail(error);
        }
        this.#leave(frame);
      },
    );
    return result;
  }

  fail(error: unknown): void {
    if (error instanceof CustomMatchAborted) {
      return;
    }
    this.#stop({
      reason: CustomMatchFailureReason.UNEXPECTED_ERROR.value,
      message: error instanceof Error ? error.message : String(error),
      error,
    });
  }

  #shouldYield(): boolean {
    return (
      performance.now() - this.#resumedAt > customMatchLimits.blockedMs && engineMutationClock.recomputesInFlight === 0
    );
  }

  async #yieldThread(): Promise<void> {
    this.#isYielding = true;
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
    this.#isYielding = false;
    this.#resumedAt = performance.now();
    this.#params.options.onYield?.();
  }

  #enter(frame: Frame): void {
    this.#frames.push(frame);
    if (isCustomCardId(frame.cardId)) {
      this.#latestCustomCardId = frame.cardId;
    }
    this.#effectDepth += frame.isEffect ? 1 : 0;
  }

  #leave(frame: Frame): void {
    this.#frames.splice(this.#frames.lastIndexOf(frame), 1);
    this.#effectDepth -= frame.isEffect ? 1 : 0;
  }

  #exceedLimit(limit: LimitParams): never {
    this.#stop(limit);
    throw new CustomMatchAborted();
  }

  #stop({ reason, message, error }: LimitParams & { error?: unknown }): void {
    if (this.#isStopped) {
      return;
    }
    this.#isStopped = true;
    if (this.#params.isMatchOver()) {
      return;
    }
    const cardIds = this.#frames.map((frame) => frame.cardId);
    const cardId = cardIds.findLast(isCustomCardId) ?? cardIds.at(-1) ?? this.#latestCustomCardId;
    this.failure = { reason, message, ...(cardId !== undefined && { cardId }) };
    logError("[engine] custom match ended as a draw:", { builds: this.builds, ...this.failure, error });
    try {
      this.#params.options.onFailure?.(this.failure);
    } finally {
      this.#params.endMatch();
    }
  }
}
