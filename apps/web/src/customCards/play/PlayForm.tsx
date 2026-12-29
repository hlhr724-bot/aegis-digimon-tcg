import { useState } from "react";
import { BotDifficulty } from "@aegis/shared/bot/BotDifficulty";
import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { EmptyState } from "@/customCards/components/EmptyState";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { LoadFailure } from "@/customCards/lab/shared/LoadFailure";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { BotOpponent } from "@/customCards/play/BotOpponent";
import { BotPanel } from "@/customCards/play/BotPanel";
import type { CustomMatchDeck, CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { CustomQueueScope } from "@/customCards/play/CustomQueueScope";
import { findPlayableDeck } from "@/customCards/play/findPlayableDeck";
import { getDeckPlayModes } from "@/customCards/play/getDeckPlayModes";
import type { PlayDeck } from "@/customCards/play/PlayDeck";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { PlayDeckList } from "@/customCards/play/PlayDeckList";
import { PlayModeCards } from "@/customCards/play/PlayModeCards";
import { QueuePanel } from "@/customCards/play/QueuePanel";
import { RoomPanel } from "@/customCards/play/RoomPanel";
import { usePlayDecks } from "@/customCards/play/usePlayDecks";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/play/customPlay.css";

type Props = Pick<CustomCardsScreenProps, "signedIn" | "navigate"> & {
  payload: CustomBuildPayload;
  target: CustomPlayTarget;
  onStartMatch: (request: CustomMatchRequest) => void;
};

const START_LABEL_KEYS = {
  [CustomPlayMode.QUEUE.value]: "lobby.enterQueue",
  [CustomPlayMode.BOT.value]: "customCards.play.startBot",
  [CustomPlayMode.PRIVATE_AUTOMATIC.value]: "customCards.play.createRoom",
  [CustomPlayMode.PRIVATE_MANUAL.value]: "customCards.play.createRoom",
} as const;

function getMatchDeck({ name, deck }: PlayDeck): CustomMatchDeck {
  return { name, mainDeck: deck.mainDeck, eggDeck: deck.eggDeck };
}

export function PlayForm({ payload, target, signedIn, navigate, onStartMatch }: Props) {
  const { t } = useTranslation();
  const { decks, isLoading, error, reload } = usePlayDecks({ payload, signedIn });
  const [deckId, setDeckId] = useState(target.deckId);
  const [chosenMode, setChosenMode] = useState<CustomPlayMode>(target.mode ?? CustomPlayMode.QUEUE.value);
  const [queueScope, setQueueScope] = useState<CustomQueueScope>(CustomQueueScope.ANY_SET.value);
  const [opponent, setOpponent] = useState<string>(BotOpponent.OFFICIAL.value);
  const [difficulty, setDifficulty] = useState<BotDifficulty>(BotDifficulty.STANDARD.value);
  const { setId, build } = payload;

  if (isLoading) {
    return <LabSkeleton shape="rows" />;
  }
  const failure = error ? (
    <LoadFailure title={t("customCards.play.decksFailed")} error={error} onRetry={() => void reload()} />
  ) : null;
  const selectedDeck = findPlayableDeck({ decks, deckId, payload, mode: chosenMode });
  const newDeckLink = signedIn ? (
    <LabLink className="cc-text-link" route={customCardsRoutes.newDeck({ setId })} navigate={navigate}>
      <Icons.Plus size={16} />
      {t("customCards.action.buildDeck")}
    </LabLink>
  ) : null;
  if (!selectedDeck) {
    return (
      failure ?? (
        <EmptyState
          compact
          title={t("customCards.play.noDeckTitle")}
          body={t("customCards.play.noDeckBody")}
          actions={newDeckLink}
        />
      )
    );
  }

  const playModes = getDeckPlayModes({ deck: selectedDeck.deck, payload });
  const mode = playModes.includes(chosenMode) ? chosenMode : (playModes[0] ?? chosenMode);
  const showcaseDecks = decks.filter(
    ({ isShowcase, deck }) => isShowcase && getDeckPlayModes({ deck, payload }).includes(CustomPlayMode.BOT.value),
  );
  const isBotMode = mode === CustomPlayMode.BOT.value;
  const isQueueMode = mode === CustomPlayMode.QUEUE.value;
  const isRoomMode = !isBotMode && !isQueueMode;

  function startMatch(playDeck: PlayDeck) {
    const botDeck =
      opponent === BotOpponent.MIRROR.value
        ? playDeck
        : showcaseDecks.find((candidate) => candidate.deckId === opponent);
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
      <section className="cc-play-library" aria-label={t("customCards.play.customDeck")}>
        <div className="cc-play-heading">
          <h2>{t("customCards.play.chooseDeck")}</h2>
          {newDeckLink}
        </div>
        {failure}
        <PlayDeckList decks={decks} payload={payload} selectedDeckId={selectedDeck.deckId} onSelect={setDeckId} />
      </section>
      <section className="cc-play-match">
        <h2>{t("customCards.play.mode")}</h2>
        <PlayModeCards deck={selectedDeck.deck} payload={payload} mode={mode} onChange={setChosenMode} />
        {playModes.length > 0 ? (
          <div className="cc-play-settings">
            {isQueueMode ? <QueuePanel customBuild={payload} scope={queueScope} onChange={setQueueScope} /> : null}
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
                onChange={setChosenMode}
                reopenedCode={target.roomCode}
              />
            ) : null}
          </div>
        ) : null}
        <Button
          icon={Icons.Swords}
          size="lg"
          disabled={playModes.length === 0}
          onClick={() => startMatch(selectedDeck)}
        >
          {t(START_LABEL_KEYS[mode])}
        </Button>
      </section>
    </>
  );
}
