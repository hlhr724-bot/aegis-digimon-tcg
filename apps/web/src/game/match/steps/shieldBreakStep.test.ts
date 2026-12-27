import { expect, it, vi } from "vitest";
import { createAnimationQueue, type AnimationStepContext } from "../../animationQueue";
import { buildSecurityBreakScene } from "../../securityClash";
import { ARROW_REACH_MS, ARROW_SWEEP_CYCLE_MS, SECURITY_BREAK_TOTAL_MS, TIMINGS } from "../../timings";
import { activeAttackArrow } from "../../trackingArrow";
import { shieldBreakStep } from "./shieldBreakStep";

const attackArrow = activeAttackArrow([
  {
    kind: "attackDeclared",
    seat: 0,
    attackerPermanentId: "attacker",
    attackerCardId: "BT1-019",
    target: { kind: "player" },
  },
])!;

async function breakTime(elapsedAt?: (now: number) => number | undefined) {
  let now = 0;
  const context: AnimationStepContext = {
    mode: "live",
    cancelled: false,
    skipping: false,
    wait: vi.fn<AnimationStepContext["wait"]>(async (ms) => {
      now += ms;
    }),
  };
  await shieldBreakStep({
    queue: createAnimationQueue(),
    setSecurityBreak: vi.fn(),
    setSecurityHitSeat: vi.fn(),
    scene: buildSecurityBreakScene({ key: 1, defenderSeat: 1, viewerSeat: 0, attackArrow }),
    ...(elapsedAt
      ? {
          attackArrowClock: (_permanentId: string, key: string) => {
            const elapsedMs = elapsedAt(now);
            return elapsedMs === undefined ? undefined : { key, elapsedMs, remainingMs: 0, observedAtMs: now };
          },
        }
      : {}),
  }).run(context);
  return now;
}

it("breaks the shield when the attack arrow reaches it", async () => {
  const paintedAt = TIMINGS.suspendRotate;
  const time = await breakTime((now) => (now < paintedAt ? undefined : now - paintedAt));
  const extra = time - SECURITY_BREAK_TOTAL_MS;
  expect(extra).toBeGreaterThanOrEqual(ARROW_REACH_MS - TIMINGS.securityArm);
  expect(extra).toBeLessThan(ARROW_REACH_MS - TIMINGS.securityArm + 16);
});

it("does not wait again for a later check of the same attack", async () => {
  expect(await breakTime(() => ARROW_SWEEP_CYCLE_MS)).toBe(SECURITY_BREAK_TOTAL_MS);
});

it("breaks on its own clock when no arrow is ever painted", async () => {
  const extra = (await breakTime(() => undefined)) - SECURITY_BREAK_TOTAL_MS;
  expect(extra).toBeLessThan(ARROW_REACH_MS - TIMINGS.securityArm + 16);
  expect(await breakTime()).toBe(SECURITY_BREAK_TOTAL_MS);
});
