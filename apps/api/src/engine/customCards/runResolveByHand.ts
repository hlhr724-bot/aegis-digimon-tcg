import { byHandTools } from "@aegis/shared/customCards/byHandTools";
import { findCustomMatchGuard } from "#api/engine/customCards/findCustomMatchGuard";
import type { EffectContext } from "#api/engine/effects/EffectContext";
import { runAction } from "#api/engine/effects/interpreter/dispatch";

const STEPS_MAX = 20;
const CHOICES = ["Done", ...byHandTools.map(({ label }) => label)];

export async function runResolveByHand(ctx: EffectContext): Promise<void> {
  if (findCustomMatchGuard(ctx) === undefined) {
    throw new Error(`${ctx.source.cardId} resolves a sentence by hand outside a custom match`);
  }
  ctx.fx.announceEffectOption?.(ctx, ctx.activeEffectText ?? "", { isByHand: true });
  for (let step = 0; step < STEPS_MAX && !ctx.game.state.gameOver; step += 1) {
    const choice = await ctx.ask.chooseOption(ctx, CHOICES, { declineIndex: 0, selectionContext: "resolveByHand" });
    const tool = byHandTools[choice - 1];
    if (tool === undefined) {
      return;
    }
    ctx.fx.announceEffectOption?.(ctx, tool.label);
    await runAction(ctx, tool.action);
  }
}
