import { expect, it } from "vitest";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CardKind } from "@aegis/shared/schema/enums";
import { catalogStoryBattles } from "@aegis/shared/story/catalogStoryBattles";
import { canDigivolveOntoWithAlternates, definitionOf } from "#api/engine/cards/cardData";
import { validateDecklist } from "#api/engine/deckValidation";
import { getStoryScenario } from "#api/story/getStoryScenario";
import { getStorySeatDeck } from "#api/story/getStorySeatDeck";
import { handBuiltStoryOpponentDecks } from "#api/story/handBuiltStoryOpponentDecks";
import "#api/cards/index";

const opponentSeat = 1;
const minimumFeaturedCopies = 2;

const featuredOpponents: readonly (readonly [string, readonly string[]])[] = [
  ["dw1-003", ["Kunemon"]],
  ["dw1-005", ["Drimogemon"]],
  ["dw1-006", ["Meramon"]],
  ["dw1-008", ["Meteormon"]],
  ["dw1-009", ["Ogremon", "Agumon"]],
  ["dw1-010", ["Ogremon", "Agumon"]],
  ["dw1-012", ["Ogremon", "Gabumon", "WaruSeadramon"]],
  ["dw1-013", ["Ogremon", "Agumon"]],
  ["dw1-014", ["Otamamon"]],
  ["dw1-015", ["Kokatorimon"]],
  ["dw1-016", ["Gabumon"]],
  ["dw1-018", ["Tekkamon"]],
  ["dw1-019", ["SkullGreymon"]],
  ["dw1-020", ["Giromon"]],
  ["dw1-022", ["Garurumon"]],
  ["dw1-023", ["Garurumon"]],
  ["dw1-024", ["Airdramon"]],
  ["dw1-029", ["Patamon"]],
  ["dw1-030", ["Patamon"]],
  ["dw1-031", ["Patamon"]],
  ["dw1-032", ["Piximon"]],
  ["dw1-036", ["Ninjamon"]],
  ["dw1-037", ["Digitamamon"]],
];

function getCoverCardId(coverImageUrl: string): string {
  return coverImageUrl.split("/").at(-1)!.split(".")[0]!;
}

it.each(featuredOpponents)("gives %s a legal opponent deck built around %j", (battleId, featured) => {
  const battle = catalogStoryBattles.find((entry) => entry.id === battleId)!;
  const deck = getStorySeatDeck({ fixture: getStoryScenario(battleId)!, seat: opponentSeat });
  expect(validateDecklist(deck, { betaBattleMode: false })).toEqual({ ok: true });
  const names = deck.mainDeck.map((card) => getCardDefinition(card)?.nameEn);
  for (const name of featured) {
    const copies = names.filter((entry) => entry === name).length;
    expect({ name, copies: Math.min(copies, minimumFeaturedCopies) }).toEqual({ name, copies: minimumFeaturedCopies });
  }
  expect(featured).toContain(getCardDefinition(getCoverCardId(battle.coverImageUrl))?.nameEn);
});

it.each([...handBuiltStoryOpponentDecks.keys()])(
  "gives every Digimon in the hand-built opponent deck of %s an evolution source",
  (battleId) => {
    const deck = getStorySeatDeck({ fixture: getStoryScenario(battleId)!, seat: opponentSeat });
    const pool = [...new Set([...deck.mainDeck, ...deck.eggDeck])].map(definitionOf);
    const stranded = pool
      .filter(
        (card) =>
          card.kinds.includes(CardKind.Digimon) &&
          !pool.some((base) => base.cardId !== card.cardId && canDigivolveOntoWithAlternates(card, base)),
      )
      .map((card) => card.cardId);
    expect(stranded).toEqual([]);
  },
);
