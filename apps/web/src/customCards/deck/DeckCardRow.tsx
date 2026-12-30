import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { ScriptModeBadge } from "@/customCards/components/ScriptModeBadge";
import type { CustomDeckSet } from "@/customCards/deck/CustomDeckSet";
import { CustomMarkLabel } from "@/customCards/deck/CustomMarkLabel";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useTranslation } from "@/i18n/useTranslation";
import { DeckStepper } from "@/screens/deckPreview";

type Props = {
  cardId: string;
  count: number;
  set: CustomDeckSet;
  blocksAutomaticPlay: boolean;
  addDisabled: boolean;
  onAdd: () => void;
  onRemove: () => void;
  onOpen: () => void;
};

export function DeckCardRow({ cardId, count, set, blocksAutomaticPlay, addDisabled, onAdd, onRemove, onOpen }: Props) {
  const { t } = useTranslation();
  const getCardName = useTranslatedCardName();
  const custom = getCardDefinition(cardId)?.custom;
  const name = getCardName(cardId) || t("customCards.name.unnamedCard");
  return (
    <li className="cc-deck-row" data-blocks={(blocksAutomaticPlay && custom?.isScripted === false) || undefined}>
      <button
        type="button"
        className="cc-deck-row__face"
        aria-label={t("customCards.card.view", { name })}
        onClick={onOpen}
      >
        <CustomCardFace cardId={cardId} />
      </button>
      <div className="cc-deck-row__copy">
        <b title={name}>{name}</b>
        {custom ? (
          <span>
            <CustomMarkLabel set={set} />
            <ScriptModeBadge isScripted={custom.isScripted} sentences={custom} plain />
          </span>
        ) : (
          <small>{cardId}</small>
        )}
      </div>
      <DeckStepper name={name} count={count} addDisabled={addDisabled} onAdd={onAdd} onRemove={onRemove} />
    </li>
  );
}
