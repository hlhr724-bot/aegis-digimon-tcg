import { useState } from "react";
import { BotDifficulty } from "@aegis/shared/bot/BotDifficulty";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { BotOpponent } from "@/customCards/play/BotOpponent";
import { BotPanel } from "@/customCards/play/BotPanel";
import type { CustomMatchDeck, CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { CustomQueueScope } from "@/customCards/play/CustomQueueScope";
import { getDeckPlayModes } from "@/customCards/play/getDeckPlayModes";
import type { PlayDeck } from "@/customCards/play/PlayDeck";
import type { LobbyDeck } from "@/customCards/play/loadLobbyDecks";
import { Icons } from "@/design/icons";
import { CustomDeckLaunch } from "@/customCards/play/CustomDeckLaunch";
import type { CustomRoomMode } from "@/customCards/play/CustomRoomInvite";
import { getDeckModeProblem } from "@/customCards/play/getDeckModeProblem";
import { QueueWaitingText } from "@/customCards/play/QueueWaitingText";
import { QueuePanel } from "@/customCards/play/QueuePanel";
import { RoomPanel } from "@/customCards/play/RoomPanel";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/play/customPlay.css";

type Props = {
  selectedDeck: LobbyDeck;
  decks: LobbyDeck[];
  onChooseDeck: () => void;
  target: CustomPlayTarget;
  launchSlot?: HTMLElement | null;
  onStartMatch: (request: CustomMatchRequest) => void;
};

function getMatchDeck({ name, deck }: PlayDeck): CustomMatchDeck {
  return { name, mainDeck: deck.mainDeck, eggDeck: deck.eggDeck };
}

export function PlayForm({ selectedDeck, decks, target, launchSlot, onChooseDeck, onStartMatch }: Props) {
  const { t } = useTranslation();
  const { payload } = selectedDeck;
  const [roomMode, setRoomMode] = useState<CustomRoomMode>();
  const requestedMode = target.mode ?? CustomPlayMode.QUEUE.value;
  const isQueueMode = requestedMode === CustomPlayMode.QUEUE.value;
  const isBotMode = requestedMode === CustomPlayMode.BOT.value;
  const isRoomMode = !isQueueMode && !isBotMode;
  const chosenMode = isRoomMode ? (roomMode ?? requestedMode) : requestedMode;
  const [queueScope, setQueueScope] = useState<CustomQueueScope>(CustomQueueScope.ANY_SET.value);
  const [opponent, setOpponent] = useState<string>(BotOpponent.OFFICIAL.value);
  const [difficulty, setDifficulty] = useState<BotDifficulty>(BotDifficulty.STANDARD.value);
  const { setId, build } = payload;

  const playModes = getDeckPlayModes({ deck: selectedDeck.deck, payload });
  const mode =
    isRoomMode && !playModes.includes(chosenMode) && playModes.includes(CustomPlayMode.PRIVATE_MANUAL.value)
      ? CustomPlayMode.PRIVATE_MANUAL.value
      : chosenMode;
  const problem = getDeckModeProblem({ deck: selectedDeck.deck, payload, mode, t });
  const showcaseDecks = decks.filter(
    ({ isShowcase, deck, payload: source }) =>
      source === payload && isShowcase && getDeckPlayModes({ deck, payload }).includes(CustomPlayMode.BOT.value),
  );
  const showcaseOpponent = showcaseDecks.find(({ key }) => key === opponent);
  const isMirrorMatch = opponent === BotOpponent.MIRROR.value;
  if (!showcaseOpponent && !isMirrorMatch && opponent !== BotOpponent.OFFICIAL.value) {
    setOpponent(BotOpponent.OFFICIAL.value);
  }

  function startMatch(playDeck: PlayDeck) {
    const botDeck = isMirrorMatch ? playDeck : showcaseOpponent;
    onStartMatch({
      customBuild: { setId, build },
      mode,
      deck: getMatchDeck(playDeck),
      ...(isQueueMode && { queueScope }),
      ...(isBotMode && { botDifficulty: difficulty, ...(botDeck && { botDeck: getMatchDeck(botDeck) }) }),
      ...(isRoomMode && target.roomCode && { room: { code: target.roomCode, host: true } }),
    });
  }

  return (
    <>
      <CustomDeckLaunch
        slot={launchSlot}
        playDeck={selectedDeck}
        mode={mode}
        disabled={!playModes.includes(mode)}
        onStart={() => startMatch(selectedDeck)}
        onChooseDeck={onChooseDeck}
      />
      <div className="lobby-setup__notices">
        <p className="lobby-setup__notice">
          {t("lobby.queueNoticePrefix")}
          <strong>
            {t(isQueueMode ? "lobby.mode.casual" : isBotMode ? "lobby.mode.practice" : "lobby.mode.private")}
          </strong>
          {t("lobby.queueNoticeSuffix", { deck: selectedDeck.name })}
        </p>
        {problem ? (
          <p role="status" className="cc-play-problem">
            {problem}
          </p>
        ) : null}
      </div>
      <div className="lobby-setup__summary">
        <span>{t("customCards.play.tab")}</span>
        <span>
          <Icons.Trophy size={14} />
          {t("lobby.format.bestOf1")}
        </span>
        {isQueueMode && !problem ? <QueueWaitingText customBuild={payload} scope={queueScope} /> : null}
      </div>
      <details className="lobby-advanced">
        <summary>
          <Icons.Settings size={18} className="lobby-advanced__icon" />
          <span className="lobby-advanced__label">
            <strong>{t("redesign.play.advancedSettings")}</strong>
            <small>
              {t(
                isQueueMode
                  ? queueScope === CustomQueueScope.ANY_SET.value
                    ? "customCards.queue.anySet"
                    : "customCards.queue.sameSetOnly"
                  : isBotMode
                    ? "customCards.bot.strength"
                    : "customCards.room.table",
              )}
            </small>
          </span>
          <Icons.ChevronDown size={18} className="lobby-advanced__chevron" />
        </summary>
        <div className="lobby-advanced__content cc-play-settings">
          {isQueueMode ? <QueuePanel scope={queueScope} onChange={setQueueScope} /> : null}
          {isBotMode ? (
            <BotPanel
              showcaseDecks={showcaseDecks}
              opponent={opponent}
              onOpponentChange={setOpponent}
              difficulty={difficulty}
              onDifficultyChange={setDifficulty}
            />
          ) : null}
          {isRoomMode ? (
            <RoomPanel
              deck={selectedDeck.deck}
              payload={payload}
              mode={mode}
              onChange={setRoomMode}
              reopenedCode={target.roomCode}
            />
          ) : null}
          <p>{t("customCards.play.rules")}</p>
        </div>
      </details>
    </>
  );
}
