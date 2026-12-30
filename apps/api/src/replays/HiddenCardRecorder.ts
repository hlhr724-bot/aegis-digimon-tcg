import type {
  ReplayHiddenCard,
  ReplayHiddenCards,
  ReplayHiddenChange,
  ReplayHiddenZone,
} from "@aegis/shared/replays/ReplayHiddenCards";
import type { CardInstance } from "@aegis/shared/schema/CardInstance";
import { Zone } from "@aegis/shared/schema/enums";
import type { PlayerState } from "@aegis/shared/schema/PlayerState";

const HIDDEN_ZONES = [Zone.Deck, Zone.EggDeck, Zone.Security] as const satisfies readonly ReplayHiddenZone[];

type CaptureParams = { player: PlayerState; frame: number };

export class HiddenCardRecorder {
  private readonly cards: ReplayHiddenCard[] = [];
  private readonly cardIndexes = new Map<string, number>();
  private readonly changes: ReplayHiddenChange[] = [];
  private readonly orders: Partial<Record<ReplayHiddenZone, number[]>> = {};

  capture({ player, frame }: CaptureParams): number {
    const knownCards = this.cards.length;
    const change: ReplayHiddenChange = { frame };
    let changed = false;
    for (const zone of HIDDEN_ZONES) {
      const order = Array.from(player[zone], (card) => this.getCardIndex(card));
      const last = this.orders[zone];
      if (last?.length === order.length && order.every((card, position) => card === last[position])) {
        continue;
      }
      this.orders[zone] = order;
      change[zone] = order;
      changed = true;
    }
    if (!changed) {
      return 0;
    }
    this.changes.push(change);
    return JSON.stringify([change, this.cards.slice(knownCards)]).length;
  }

  toHiddenCards(): ReplayHiddenCards {
    return { cards: this.cards, changes: this.changes };
  }

  private getCardIndex({ instanceId, cardId, artId }: CardInstance): number {
    const known = this.cardIndexes.get(instanceId);
    if (known !== undefined) {
      return known;
    }
    const index = this.cards.push({ instanceId, cardId, artId }) - 1;
    this.cardIndexes.set(instanceId, index);
    return index;
  }
}
