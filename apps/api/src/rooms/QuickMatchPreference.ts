import { QuickMatchPolicy } from "#api/rooms/QuickMatchPolicy";
import type { Presence } from "colyseus";

type Params = { presence: Pick<Presence, "get" | "setex"> };

export class QuickMatchPreference {
  constructor(private readonly params: Params) {}

  async recordOpponents(accountIds: readonly [string, string]): Promise<void> {
    const [first, second] = accountIds;
    await Promise.all([this.rememberOpponent(first, second), this.rememberOpponent(second, first)]);
  }

  async isRecentOpponent(accountId: string, opponentId: string): Promise<boolean> {
    const [first, second] = await Promise.all([
      this.getRecentOpponents(accountId),
      this.getRecentOpponents(opponentId),
    ]);
    return first.includes(opponentId) || second.includes(accountId);
  }

  private async rememberOpponent(accountId: string, opponentId: string): Promise<void> {
    const previous = await this.getRecentOpponents(accountId);
    const recent = [opponentId, ...previous.filter((id) => id !== opponentId)];
    await this.params.presence.setex(
      `aegis:quick-opponent:${accountId}`,
      recent.slice(0, QuickMatchPolicy.rememberedOpponents).join(","),
      QuickMatchPolicy.opponentRetentionSeconds,
    );
  }

  private async getRecentOpponents(accountId: string): Promise<string[]> {
    const stored: unknown = await this.params.presence.get(`aegis:quick-opponent:${accountId}`);
    return typeof stored === "string" ? stored.split(",") : [];
  }
}
