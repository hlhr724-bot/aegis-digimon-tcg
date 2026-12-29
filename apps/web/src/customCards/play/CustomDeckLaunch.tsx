import { createPortal } from "react-dom";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { isCustomCardId } from "@aegis/shared/customCards/isCustomCardId";
import { CustomCardFace } from "@/customCards/components/CustomCardFace";
import type { PlayDeck } from "@/customCards/play/PlayDeck";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { Panel } from "@/design/surfaces";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  slot?: HTMLElement | null;
  playDeck: PlayDeck;
  mode: CustomPlayMode;
  disabled: boolean;
  onStart: () => void;
  onChooseDeck: () => void;
};

const ROOM = { label: "customCards.play.createRoom", shortLabel: "lobby.create", icon: Icons.Link2 } as const;
const ACTIONS = {
  [CustomPlayMode.QUEUE.value]: {
    label: "lobby.enterQueue",
    shortLabel: "redesign.play.short.queue",
    icon: Icons.Swords,
  },
  [CustomPlayMode.BOT.value]: {
    label: "customCards.play.startBot",
    shortLabel: "redesign.play.short.bot",
    icon: Icons.Bot,
  },
  [CustomPlayMode.PRIVATE_AUTOMATIC.value]: ROOM,
  [CustomPlayMode.PRIVATE_MANUAL.value]: ROOM,
} as const;

export function CustomDeckLaunch({ slot, playDeck, mode, disabled, onStart, onChooseDeck }: Props) {
  const { t } = useTranslation();
  const { name, deck } = playDeck;
  const cover = [...deck.mainDeck, ...deck.eggDeck].find(isCustomCardId) ?? deck.mainDeck[0];
  const action = ACTIONS[mode];
  const bar = (
    <Panel as="section" className="lobby-active-strip" aria-label={t("customCards.play.customDeck")}>
      <button type="button" className="lobby-active-strip__jump" onClick={onChooseDeck}>
        <span className="lobby-active-strip__thumb" aria-hidden="true">
          {cover ? <CustomCardFace cardId={cover} /> : <Icons.Cards size={20} />}
        </span>
        <span className="lobby-active-strip__text">
          <span className="lobby-active-strip__eyebrow">{t("customCards.play.customDeck")}</span>
          <span className="lobby-active-strip__name">{name}</span>
          <span className="lobby-active-strip__meta">
            <span className="lobby-active-strip__counts">
              {t("cardLab.deckCounts", { main: deck.mainDeck.length, eggs: deck.eggDeck.length })}
            </span>
            <span className="lobby-custom-format">{t("customCards.play.tab")}</span>
          </span>
        </span>
      </button>
      <div className="lobby-launch">
        <Button icon={action.icon} disabled={disabled} aria-label={t(action.label)} onClick={onStart}>
          <span className="lobby-launch__label">{t(action.label)}</span>
          <span className="lobby-launch__short" aria-hidden="true">
            {t(action.shortLabel)}
          </span>
        </Button>
      </div>
    </Panel>
  );
  return slot ? createPortal(bar, slot) : bar;
}
