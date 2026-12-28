import type { ReactNode } from "react";
import { getCardDefinition } from "@aegis/shared/cards/registry";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import { ScriptModeBadge } from "@/customCards/components/ScriptModeBadge";
import { getCardDisplayId } from "@/customCards/getCardDisplayId";
import { useCustomBuildVersion } from "@/customCards/builds/useCustomBuildVersion";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/components/customCardTile.css";

type Props = {
  cardId: string;
  onOpen: (cardId: string) => void;
  openLabel?: string;
  count?: number;
  limit?: number;
  state?: ReactNode;
  controls?: ReactNode;
};

export function CustomCardTile({ cardId, onOpen, openLabel, count, limit = 4, state, controls }: Props) {
  useCustomBuildVersion();
  const { t } = useTranslation();
  const getCardName = useTranslatedCardName();
  const definition = getCardDefinition(cardId);
  const name = (definition && getCardName(cardId)) || t("customCards.name.unnamedCard");
  return (
    <article className="cc-card-tile">
      <button
        type="button"
        className="cc-card-tile__open"
        aria-label={openLabel ?? t("customCards.card.view", { name })}
        onClick={() => onOpen(cardId)}
      >
        <CustomCardFace cardId={cardId} />
      </button>
      {count === undefined ? null : (
        <span className="cc-card-tile__count" role="img" aria-label={t("customCards.card.copies", { count, limit })}>
          {count}
          <small>/{limit}</small>
        </span>
      )}
      <div className="cc-card-tile__copy">
        <b title={name}>{name}</b>
        {definition ? (
          <span>
            <small>{getCardDisplayId(cardId)}</small>
            {definition.custom ? (
              <ScriptModeBadge isScripted={definition.custom.isScripted} sentences={definition.custom} plain />
            ) : null}
          </span>
        ) : null}
        {state ? <span className="cc-card-tile__state">{state}</span> : null}
      </div>
      {controls ? <div className="cc-card-tile__controls">{controls}</div> : null}
    </article>
  );
}
