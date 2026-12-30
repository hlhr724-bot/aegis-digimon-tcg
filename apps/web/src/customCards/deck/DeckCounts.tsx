import type { ResolvedCustomDeck } from "@aegis/shared/customCards/CustomDeckContracts";
import { EGG_DECK_TARGET, MAIN_DECK_TARGET } from "@aegis/shared/decks/legality";
import { useTranslation } from "@/i18n/useTranslation";
import { CountChip } from "@/screens/CountChip";

type Props = { deck: ResolvedCustomDeck };

export function DeckCounts({ deck }: Props) {
  const { t } = useTranslation();
  const mainCount = deck.mainDeck.length;
  const eggCount = deck.eggDeck.length;
  return (
    <div className="cc-deck-counts">
      <CountChip
        label={t("deck.main")}
        count={mainCount}
        target={MAIN_DECK_TARGET}
        done={mainCount === MAIN_DECK_TARGET}
      />
      <CountChip label={t("deck.egg")} count={eggCount} target={EGG_DECK_TARGET} done={eggCount === EGG_DECK_TARGET} />
    </div>
  );
}
