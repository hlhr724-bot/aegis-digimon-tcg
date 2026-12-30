import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import type { CustomMatchOptions } from "@/customCards/play/CustomMatchSetup";
import type { PrivateSealedGameTicket } from "@aegis/shared/sealed/private/PrivateSealedContracts";
import { createLazyComponent } from "@/net/createLazyComponent";
import { BotDifficulty } from "@aegis/shared/bot/BotDifficulty";
import { BotStyle } from "@aegis/shared/bot/BotStyle";
import type { BotSettings } from "@aegis/shared/bot/BotSettings";
import { isBotDifficulty } from "@aegis/shared/bot/isBotDifficulty";
import { isBotStyle } from "@aegis/shared/bot/isBotStyle";
import { readBotSettings } from "@/bot/readBotSettings";
import { withSecurityCount } from "@/bot/withSecurityCount";
import { BOT_HANDICAP_MAX_SECURITY, BOT_HANDICAP_MIN_SECURITY } from "@aegis/shared/bot/BotHandicap";
import { isOpeningHandInDeck } from "@aegis/shared/decks/openingHand/isOpeningHandInDeck";
import { OpeningHandPicker } from "@/screens/OpeningHandPicker";
import { SECURITY_STACK_SIZE } from "@aegis/shared/rules/SECURITY_STACK_SIZE";
import { readBotDeckPreference } from "@/bot/readBotDeckPreference";
import { saveBotDeckPreference } from "@/bot/saveBotDeckPreference";
import { GameModeSwitch } from "@/screens/GameModeSwitch";
import { LobbyMode } from "@/screens/LobbyMode";
import { GameMode } from "@aegis/shared/manual/GameMode";
import { useTranslatedCardName } from "@/i18n/useTranslatedCardName";
import { MatchQueue } from "@aegis/shared/matchmaking/MatchQueue";
import type { MatchQueueSelection } from "@aegis/shared/matchmaking/MatchQueueSelection";
import { MatchQueueActivitySummary } from "@/matchmaking/MatchQueueActivitySummary";
import { getMatchQueueKey } from "@aegis/shared/matchmaking/getMatchQueueKey";
import { useMatchQueueCounts } from "@/matchmaking/useMatchQueueCounts";
import { getMatchQueueSelection } from "@/matchmaking/getMatchQueueSelection";

import { communityApi } from "@/community/client";
import { communityDeckListing } from "@/community/communityDeckListing";
/* Lobby / matchmaking. Pick a deck and enter the queue. "Quick Match" waits for a
   second human client; "Practice vs AI" seats a bot automatically server-side;
   "Private Match" creates or joins a code-locked room. A sticky bar keeps the
   chosen deck and the button that starts the chosen mode in reach while the
   player scrolls the deck picker. */

import { Fragment, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  allCards,
  MATCH_TIMER_REFILL_SECONDS,
  MATCH_TIMER_START_SECONDS,
  type MatchBestOf,
  type MatchTimerOptions,
  formatPairViolations,
  formatCopyLimit,
  deckFormat,
  deckFormatSettings,
  formatIsUnlimited,
  type DeckFormat,
  isBetaOnlyCard,
  sharedCardNumberGroups,
  deckLegality,
} from "@aegis/shared";
import { Alert, Button, Dialog, IconButton, type PlayerIdentity, type Screen } from "../design/primitives";
import { CoverThumb } from "../design/cards";
import { Panel } from "../design/surfaces";
import { Icons, type IconComponent } from "../design/icons";
import { displayCoverArt, displayCoverCard, type DeckListing } from "../game/decks";
import { FAMOUS_DECKS, FAMOUS_DECK_GROUPS } from "@/game/famousDecks";
import { selectableDecks } from "@/game/selectableDecks";
import { RANDOM_SET_BOT_DECK_PREFIX } from "@aegis/shared/decks/randomSetBotDeckPrefix";
import { useTranslation, type Translate } from "../i18n";
import { RankedQueueNotes } from "../account/RankedQueueNotes";
import { RankedConfirmDialog } from "../account/RankedConfirmDialog";
import { useRankedQueueStart } from "../account/useRankedQueueStart";
import { useSignedIn } from "../account/useSignedIn";
import { RankedBestOfChoice } from "@/ranked/RankedBestOfChoice";
import { RankedFormatChoice } from "@/ranked/RankedFormatChoice";
import { RankedQueueSwitch } from "@/ranked/RankedQueueSwitch";
import { useRankedConfig } from "@/ranked/useRankedConfig";
import { PlayHeader } from "@/play/PlayHeader";
import { PlayTab } from "@/play/PlayTab";
import { DeckColorDots, DeckPicker } from "./DeckPicker";
import { FamousDeckListDialog } from "./FamousDeckListDialog";
import { DeckFormatSelector } from "@/screens/DeckFormatSelector";
import { GameFormatSwitch } from "@/screens/GameFormatSwitch";
import { PrivateSidebar } from "@/screens/PrivateSidebar";
import { deckFormatLabel } from "@/screens/deckFormatLabel";
import { MatchFormatSettings } from "./MatchFormatSettings";
import { RollbackSettings } from "@/screens/RollbackSettings";
import { GuestApprovalSettings } from "@/screens/GuestApprovalSettings";
import { SpectatorSettings } from "@/screens/SpectatorSettings";
import { MatchmakingCooldownBanner } from "@/screens/MatchmakingCooldownBanner";
import { TurnOrderSettings } from "@/screens/TurnOrderSettings";
import { PrivateTurnOrder } from "@aegis/shared/protocol/PrivateTurnOrder";
import { MatchTimerSettings } from "./MatchTimerSettings";
import { loadMatchFormatPreference, saveMatchFormatPreference } from "./matchFormatPreference";
import { loadDeckFormatPreference } from "@/screens/loadDeckFormatPreference";
import { saveDeckFormatPreference } from "@/screens/saveDeckFormatPreference";
import "./lobby.css";
import { lookupPrivateRoom } from "../net/client";
import { BotOpponentPreview } from "@/bot/personas/BotOpponentPreview";
import { useLiveMatches } from "./useLiveMatches";
import { deckHasBetaCards } from "@/screens/deckHasBetaCards";
import { isBetaCard } from "@/screens/isBetaCard";

const CustomMatchSetup = createLazyComponent({
  load: () => import("@/customCards/play/CustomMatchSetup"),
  pick: (module) => module.CustomMatchSetup,
});

const PrivateSealed = createLazyComponent({
  load: () => import("@/sealed/PrivateSealed"),
  pick: (module) => module.PrivateSealed,
});

/** The private room a finished match returns to. Its host reopens it under the same code. */
export interface PrivateRoom {
  gameMode?: GameMode;
  code: string;
  host: boolean;
  unlimited?: boolean;
  format?: DeckFormat;
}

export type StartMode =
  | "casual"
  | "unlimited"
  | "ranked"
  | "beta"
  | "bot"
  | "private_host"
  | "private_guest"
  | "spectator";
export type RandomDeckPool = "mine" | "famous" | "all";

export function randomDeckPool(
  personalDecks: readonly DeckListing[],
  scope: RandomDeckPool,
  betaAllowed = false,
  unlimited = false,
  format?: DeckFormat,
): DeckListing[] {
  const candidates =
    scope === "mine"
      ? personalDecks
      : scope === "famous"
        ? FAMOUS_DECKS
        : selectableDecks({ personalDecks, famousDecks: FAMOUS_DECKS });
  const eligible = candidates.filter(
    (deck) => deckLegality(deck, { unlimited, format }).legal && (betaAllowed || !deckHasBetaCards(deck, format)),
  );
  return [...new Map(eligible.map((deck) => [deck.id, deck])).values()];
}

export function randomDeckId(decks: readonly DeckListing[], random = Math.random): string | undefined {
  if (decks.length === 0) return undefined;
  return decks[Math.floor(random() * decks.length)]?.id;
}

interface Mode {
  key: LobbyMode;
  title: string;
  desc: string;
  icon: IconComponent;
  meta: string;
  available: boolean;
}

/** The one button that starts the chosen mode; it lives in the sticky deck bar. */
interface LaunchAction {
  label: string;
  shortLabel: string;
  /** Matches only other beta decks: flagged with a tag so the label, and the bar's layout, stay put. */
  beta?: boolean;
  icon: IconComponent;
  disabled: boolean;
  onClick: () => void;
}

const ACTIVE_DECK_CARD_GAP = 12;

const SECURITY_SIDES = [
  { key: "playerSecurity", label: "lobby.playerSecurity" },
  { key: "botSecurity", label: "lobby.botSecurity" },
] as const;

const SECURITY_COUNTS = Array.from(
  { length: BOT_HANDICAP_MAX_SECURITY - BOT_HANDICAP_MIN_SECURITY + 1 },
  (_, index) => BOT_HANDICAP_MIN_SECURITY + index,
);

/* Scrolls only the lobby's own scroller: `scrollIntoView` would also move every
   scrollable ancestor, and the app stage around the lobby is one. The card is
   centred in the part the sticky deck bar (measured where it sticks, since it
   may not be stuck yet) and the bottom nav padding leave visible, top edge first
   when it does not fit. */
function scrollToActiveDeckCard() {
  const card = document.querySelector<HTMLElement>(".lobby-content .deck-list-card.is-active");
  const scroller = card?.closest<HTMLElement>(".lobby-page");
  if (!card || !scroller) return;
  const collapsedGroup = card.closest("details");
  if (collapsedGroup && !collapsedGroup.open) collapsedGroup.open = true;
  const scrollerBox = scroller.getBoundingClientRect();
  const stickyBar = scroller.querySelector<HTMLElement>(".lobby-active-strip");
  const stickyBottom = stickyBar
    ? (Number.parseFloat(getComputedStyle(stickyBar).top) || 0) + stickyBar.offsetHeight
    : 0;
  const visibleTop = scrollerBox.top + stickyBottom + ACTIVE_DECK_CARD_GAP;
  const visibleBottom = scrollerBox.bottom - (Number.parseFloat(getComputedStyle(scroller).paddingBottom) || 0);
  const cardBox = card.getBoundingClientRect();
  const centringOffset = cardBox.top + cardBox.height / 2 - (visibleTop + visibleBottom) / 2;
  scroller.scrollTop += Math.min(centringOffset, cardBox.top - visibleTop);
}

type InitialLobbyModeParams = {
  initialMode: LobbyMode | undefined;
  customTarget?: CustomPlayTarget;
  privateEntry: boolean;
};

function getInitialLobbyMode({ initialMode, privateEntry, customTarget }: InitialLobbyModeParams): LobbyMode {
  if (customTarget?.mode === CustomPlayMode.BOT.value) return LobbyMode.PRACTICE.value;
  if (
    privateEntry ||
    customTarget?.roomCode ||
    customTarget?.mode === CustomPlayMode.PRIVATE_AUTOMATIC.value ||
    customTarget?.mode === CustomPlayMode.PRIVATE_MANUAL.value
  ) {
    return LobbyMode.PRIVATE.value;
  }
  return initialMode ?? LobbyMode.CASUAL.value;
}

const modesFor = (t: Translate): Mode[] => [
  {
    key: LobbyMode.CASUAL.value,
    title: t("lobby.mode.casual"),
    desc: t("lobby.mode.casualDesc"),
    icon: Icons.Swords,
    meta: t("lobby.mode.casualMeta"),
    available: true,
  },
  {
    key: LobbyMode.PRACTICE.value,
    title: t("lobby.mode.practice"),
    desc: t("lobby.mode.practiceDesc"),
    icon: Icons.Bot,
    meta: t("lobby.mode.practiceMeta"),
    available: true,
  },
  {
    key: LobbyMode.PRIVATE.value,
    title: t("lobby.mode.private"),
    desc: t("lobby.mode.privateDesc"),
    icon: Icons.Link2,
    meta: t("lobby.mode.privateMeta"),
    available: true,
  },
];

export function Lobby({
  player,
  decks,
  borrowedDeck,
  onBorrowCommunityDeck,
  onUseProviderDeck,
  onOpenCommunityDeck,
  accountId,
  activeDeckId,
  onSelectDeck,
  onCopyDeck,
  onEditDeck,
  onNav,
  onStart: onStartRequested,
  onStartPrivateSealedGame,
  invitedRoomCode,
  privateRoom,
  onLeavePrivateRoom,
  onOpenCustomRoom,
  customPlay,
  timerOptions,
  onTimerOptionsChange,
  bestOf: initialBestOf,
  onBestOfChange,
  rankedBestOf: initialRankedBestOf,
  onRankedBestOfChange,
  allowRollback = false,
  onAllowRollbackChange,
  requireGuestApproval = false,
  onRequireGuestApprovalChange,
  spectatorsSeeHands = false,
  onSpectatorsSeeHandsChange,
  spectatorsCanChat = false,
  onSpectatorsCanChatChange,
  matchmakingCooldownUntil = null,
  turnOrder = PrivateTurnOrder.RANDOM.value,
  onTurnOrderChange,
  gameMode = GameMode.AUTOMATIC.value,
  onGameModeChange,
  openMatchSettings = false,
  initialRanked = false,
  initialMode,
  challengeFriendName,
  onCancelChallenge,
  queueChallenge,
  onQueueChallengeHandled,
}: {
  onStartPrivateSealedGame?: (ticket: PrivateSealedGameTicket) => void;
  queueChallenge?: MatchQueueSelection;
  onQueueChallengeHandled?: () => void;
  challengeFriendName?: string;
  onCancelChallenge?: () => void;
  gameMode?: GameMode;
  onGameModeChange?: (mode: GameMode) => void;
  openMatchSettings?: boolean;
  initialRanked?: boolean;
  initialMode?: LobbyMode;
  allowRollback?: boolean;
  onAllowRollbackChange?: (allow: boolean) => void;
  requireGuestApproval?: boolean;
  onRequireGuestApprovalChange?: (required: boolean) => void;
  spectatorsSeeHands?: boolean;
  onSpectatorsSeeHandsChange?: (enabled: boolean) => void;
  spectatorsCanChat?: boolean;
  onSpectatorsCanChatChange?: (enabled: boolean) => void;
  matchmakingCooldownUntil?: number | null;
  turnOrder?: PrivateTurnOrder;
  onTurnOrderChange?: (turnOrder: PrivateTurnOrder) => void;
  timerOptions?: MatchTimerOptions;
  onTimerOptionsChange?: (options: Required<MatchTimerOptions>) => void;
  bestOf?: MatchBestOf;
  onBestOfChange?: (bestOf: MatchBestOf) => void;
  rankedBestOf?: MatchBestOf;
  onRankedBestOfChange?: (bestOf: MatchBestOf) => void;
  player: PlayerIdentity;
  decks: DeckListing[];
  /** A community deck picked to play with; selectable like a preset but never saved. */
  borrowedDeck?: DeckListing;
  onBorrowCommunityDeck?: (id: string) => void;
  onUseProviderDeck?: (deck: DeckListing) => void;
  onOpenCommunityDeck?: (id: string) => void;
  /** The signed-in account, so community tiles can be liked from the picker. */
  accountId?: string;
  activeDeckId: string;
  onSelectDeck: (id: string) => void;
  onCopyDeck: (deck: DeckListing) => void;
  onEditDeck?: (deck: DeckListing) => void;
  onNav: (s: Screen) => void;
  onStart: (
    mode: StartMode,
    roomCode?: string,
    botDeckId?: string,
    betaBattleMode?: boolean,
    deckId?: string | DeckListing,
    unlimited?: boolean,
    format?: DeckFormat,
    botSettings?: BotSettings,
    gameMode?: GameMode,
  ) => void;
  /** A code carried in by an invite link; opens the private join form with it filled in. */
  invitedRoomCode?: string;
  privateRoom?: PrivateRoom;
  onLeavePrivateRoom?: () => void;
  onOpenCustomRoom?: (code: string) => void;
  customPlay?: CustomMatchOptions;
}) {
  const [privateSealed, setPrivateSealed] = useState(() => {
    if (new URLSearchParams(location.search).has("privateSealed")) {
      return true;
    }
    if (
      invitedRoomCode ||
      privateRoom ||
      queueChallenge ||
      challengeFriendName ||
      initialMode ||
      customPlay?.target ||
      openMatchSettings ||
      initialRanked
    ) {
      return false;
    }
    try {
      return Boolean(sessionStorage.getItem("aegis:private-sealed-code"));
    } catch {
      return false;
    }
  });
  const [sealedFormat, setSealedFormat] = useState(false);
  const getCardName = useTranslatedCardName();
  const { t } = useTranslation();
  const MODES = modesFor(t);
  const [timer, setTimer] = useState<Required<MatchTimerOptions>>(() => ({
    matchTimer: timerOptions?.matchTimer ?? true,
    timerStartSeconds: timerOptions?.timerStartSeconds ?? MATCH_TIMER_START_SECONDS,
    timerRefillSeconds: MATCH_TIMER_REFILL_SECONDS,
  }));
  function changeTimer(options: Required<MatchTimerOptions>) {
    setTimer(options);
    onTimerOptionsChange?.(options);
  }
  const [bestOf, setBestOf] = useState<MatchBestOf>(() => initialBestOf ?? loadMatchFormatPreference());
  function changeBestOf(next: MatchBestOf) {
    setBestOf(next);
    saveMatchFormatPreference(next);
    onBestOfChange?.(next);
  }
  const [selectedFormat, setSelectedFormat] = useState<DeckFormat>(() =>
    privateRoom
      ? deckFormat(privateRoom.format, privateRoom.unlimited)
      : (loadDeckFormatPreference() ?? deckFormat(decks.find((deck) => deck.id === activeDeckId)?.format)),
  );
  const [mode, setMode] = useState<LobbyMode>(() =>
    getInitialLobbyMode({
      initialMode,
      customTarget: customPlay?.target,
      privateEntry: Boolean(invitedRoomCode || privateRoom || challengeFriendName),
    }),
  );
  const [customSelected, setCustomSelected] = useState(Boolean(customPlay?.target));
  const [customLaunchSlot, setCustomLaunchSlot] = useState<HTMLDivElement | null>(null);
  const usingCustom = customSelected && Boolean(customPlay);
  const [betaConfirmationOpen, setBetaConfirmationOpen] = useState(false);
  const sealedSetup = mode === LobbyMode.PRIVATE.value && sealedFormat;
  const [privateSub, setPrivateSub] = useState<"create" | "join">(invitedRoomCode ? "join" : "create");
  const [roomCodeInput, setRoomCodeInput] = useState(invitedRoomCode ?? "");
  const [preferredBotDeckId, setPreferredBotDeckId] = useState(readBotDeckPreference);
  const [botSettings, setBotSettings] = useState(readBotSettings);
  const [chosenHand, setChosenHand] = useState<readonly string[]>([]);
  const [handPickerOpen, setHandPickerOpen] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem("aegis.botSettings", JSON.stringify(botSettings));
    } catch {}
  }, [botSettings]);
  const [guestRules, setGuestRules] = useState<{
    code: string;
    unlimited: boolean;
    format?: DeckFormat;
    gameMode?: GameMode;
    turnOrder: PrivateTurnOrder;
    spectatorsSeeHands?: boolean;
    spectatorsCanChat?: boolean;
  }>();
  const [guestLookupFailed, setGuestLookupFailed] = useState(false);
  const guestCode = privateRoom?.code ?? roomCodeInput;
  const onOpenCustomRoomRef = useRef(onOpenCustomRoom);
  onOpenCustomRoomRef.current = onOpenCustomRoom;
  const privateGuest = !usingCustom && mode === "private" && (privateRoom ? !privateRoom.host : privateSub === "join");
  useEffect(() => {
    if (!privateGuest || privateRoom) return;
    let cancelled = false;
    setGuestRules(undefined);
    setGuestLookupFailed(false);
    if (guestCode.length === 6) {
      void lookupPrivateRoom(guestCode)
        .then((rules) => {
          if (cancelled) {
            return;
          }
          if (rules.customBuild && onOpenCustomRoomRef.current) {
            onOpenCustomRoomRef.current(guestCode);
            return;
          }
          setGuestRules({
            code: guestCode,
            unlimited: rules.unlimited,
            format: rules.format,
            gameMode: rules.gameMode,
            turnOrder: rules.turnOrder,
            ...(rules.spectatorsSeeHands ? { spectatorsSeeHands: true } : {}),
            ...(rules.spectatorsCanChat ? { spectatorsCanChat: true } : {}),
          });
        })
        .catch(() => {
          if (!cancelled) setGuestLookupFailed(true);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [privateGuest, privateRoom, guestCode]);
  const format: DeckFormat =
    mode === "private" && privateRoom
      ? deckFormat(privateRoom.format, privateRoom.unlimited)
      : privateGuest
        ? deckFormat(guestRules?.format, guestRules?.unlimited)
        : selectedFormat;
  const unlimited = formatIsUnlimited(format);
  function changeFormat(next: DeckFormat) {
    setSelectedFormat(next);
    saveDeckFormatPreference(next);
  }
  const banlistLimit = (id: string) => formatCopyLimit(id, format);
  const onStart = useCallback(
    (...args: Parameters<typeof onStartRequested>) => {
      const selectedMode = privateRoom?.gameMode ?? guestRules?.gameMode ?? gameMode;
      if (selectedMode === GameMode.MANUAL.value && args[0] !== "bot" && args[0] !== "spectator") {
        onStartRequested(args[0], args[1], args[2], true, args[4], unlimited, format, undefined, GameMode.MANUAL.value);
        return;
      }
      if (args[0] === "ranked") {
        onStartRequested("ranked", args[1], args[2], args[3], args[4], false, format);
        return;
      }
      if (args[0] === "spectator") {
        onStartRequested(...args);
        return;
      }
      if (args[0] === "bot") {
        const requestedFormat = format === "standard" || format === "unlimited" ? args[6] : format;
        onStartRequested(
          args[0],
          args[1],
          args[2],
          args[3],
          args[4],
          unlimited ? true : args[5],
          requestedFormat,
          args[7],
        );
        return;
      }
      if (unlimited) {
        const startMode = args[0] === "casual" ? "unlimited" : args[0];
        if (format === "unlimited") {
          if (startMode === "unlimited" && args.length === 1) onStartRequested(startMode);
          else
            onStartRequested(startMode, args[1], args[2], args[3], args[4], startMode === "unlimited" ? args[5] : true);
        } else onStartRequested(startMode, args[1], args[2], args[3], args[4], true, format);
        return;
      }
      if (format === "standard") {
        onStartRequested(...args);
        return;
      }
      onStartRequested(args[0], args[1], args[2], args[3], args[4], args[5], format);
    },
    [onStartRequested, format, unlimited, gameMode, guestRules?.gameMode, privateRoom?.gameMode],
  );
  const randomDrawVersion = useRef(0);
  const matchSetup = useRef<HTMLElement>(null);
  useEffect(() => {
    if (openMatchSettings) matchSetup.current?.scrollIntoView({ block: "center" });
  }, [openMatchSettings]);
  const liveMatchCount = useLiveMatches({ pageSize: 1 }).page?.total;
  const rankedConfig = useRankedConfig();
  const rankedEnabled = rankedConfig?.enabled === true;
  const rankedFormats = rankedConfig?.formats ?? [];
  const alysionFormat = deckFormatSettings(format).set === "alysion";
  const rankedFallbackFormat = rankedConfig?.formats.includes("standard") ? "standard" : rankedConfig?.formats[0];
  const rankedFormatEnabled =
    rankedConfig?.formats.includes(format) === true || (alysionFormat && rankedFallbackFormat !== undefined);
  const [rankedQueue, setRankedQueue] = useState(initialRanked);
  const [requestedRankedBestOf, setRequestedRankedBestOf] = useState<MatchBestOf>(initialRankedBestOf ?? 1);
  const rankedBestOfOptions = rankedConfig?.bestOf ?? [1];
  const rankedBestOf = rankedBestOfOptions.includes(requestedRankedBestOf) ? requestedRankedBestOf : 1;
  function changeRankedBestOf(next: MatchBestOf) {
    setRequestedRankedBestOf(next);
    onRankedBestOfChange?.(next);
  }
  const signedIn = useSignedIn();
  const [pendingChallengeKey, setPendingChallengeKey] = useState<string>();
  const [randomDrawing, setRandomDrawing] = useState(false);
  const [randomError, setRandomError] = useState(false);
  const [randomSelected, setRandomSelected] = useState(false);
  const [randomPoolScope, setRandomPoolScope] = useState<RandomDeckPool>("all");
  const [viewedDeck, setViewedDeck] = useState<DeckListing | null>(null);
  const [betaQueueChosen, setBetaQueueChosen] = useState(false);
  // Which modes route an unreleased-card deck into the separate beta queue.
  const manualMatch = (privateRoom?.gameMode ?? guestRules?.gameMode ?? gameMode) === GameMode.MANUAL.value;
  const betaQueueMode = format === "standard" && mode === "casual";
  // Private and bot rooms have no public queue, so they take an unreleased-card deck
  // without the queue routing a public match needs.
  const betaAllowed =
    gameMode === GameMode.MANUAL.value ||
    guestRules?.gameMode === GameMode.MANUAL.value ||
    betaQueueMode ||
    mode === "private" ||
    mode === "practice";
  const userDecks = useMemo(() => {
    return decks
      .map((deck) => ({
        deck,
        legal: deckLegality(deck, { unlimited, format }).legal && (betaAllowed || !deckHasBetaCards(deck, format)),
      }))
      .sort((a, b) => Number(b.legal) - Number(a.legal));
  }, [decks, betaAllowed, unlimited, format]);
  const editDeck = useCallback(
    (deck: DeckListing) => {
      if (onEditDeck) {
        onEditDeck(deck);
        return;
      }
      onSelectDeck(deck.id);
      onNav("deck");
    },
    [onEditDeck, onSelectDeck, onNav],
  );
  const buildDeck = useCallback(() => onNav("deck"), [onNav]);
  const pickCommunityDeck = useCallback(
    (id: string) => {
      setRandomSelected(false);
      onBorrowCommunityDeck?.(id);
    },
    [onBorrowCommunityDeck],
  );
  const openCommunityDeck = useCallback((id: string) => onOpenCommunityDeck?.(id), [onOpenCommunityDeck]);
  const selectable = selectableDecks({ personalDecks: decks, famousDecks: FAMOUS_DECKS });
  const availableDecks = borrowedDeck ? [borrowedDeck, ...selectable] : selectable;
  const active = availableDecks.find((d) => d.id === activeDeckId) ?? availableDecks[0];
  const activeCollection = FAMOUS_DECK_GROUPS.find((group) =>
    group.decks.some((deck) => deck.id === active?.id),
  )?.collection;
  const activeIsPreset = activeCollection !== undefined;
  const activeIsBorrowed = borrowedDeck !== undefined && active?.id === borrowedDeck.id;
  const vsBot = mode === "practice";
  const openingHand = useMemo(() => {
    const playable = !randomSelected && active && isOpeningHandInDeck({ hand: chosenHand, mainDeck: active.mainDeck });
    return playable ? chosenHand : [];
  }, [randomSelected, active, chosenHand]);
  const banViolations = useMemo(() => {
    if (!active || unlimited) return [];
    const cardIds = [...active.mainDeck, ...active.eggDeck];
    const counts = new Map<string, number>();
    for (const id of cardIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    const violations = [...counts.entries()]
      .filter(([id, n]) => n > banlistLimit(id))
      .map(([id, n]) => ({ id, n, cap: banlistLimit(id) }));
    for (const [, members] of sharedCardNumberGroups(cardIds)) {
      if (members.length < 2) continue;
      const n = members.reduce((sum, id) => sum + (counts.get(id) ?? 0), 0);
      const cap = Math.min(...members.map(banlistLimit));
      if (n > cap) violations.push({ id: members.join(" + "), n, cap });
    }
    return violations;
  }, [active, unlimited, format]);
  const pairViolations = useMemo(
    () => (active && !unlimited ? formatPairViolations([...active.mainDeck, ...active.eggDeck], format) : []),
    [active, unlimited, format],
  );
  const isBotPresetUnplayable = (deck: DeckListing) =>
    !deckLegality(deck, { format }).legal || (!betaAllowed && deckHasBetaCards(deck, format));
  const preferredOwnBotDeck = preferredBotDeckId.startsWith("mine:")
    ? decks.find((deck) => deck.id === preferredBotDeckId.slice(5))
    : undefined;
  const preferredBotPreset = FAMOUS_DECKS.find((deck) => deck.id === preferredBotDeckId);
  const preferredBotRandomSet = FAMOUS_DECK_GROUPS.find(
    (group) => `${RANDOM_SET_BOT_DECK_PREFIX}${group.collection}` === preferredBotDeckId,
  );
  const preferredBotDeckPlayable =
    (preferredOwnBotDeck !== undefined && deckLegality(preferredOwnBotDeck, { unlimited, format }).legal) ||
    (preferredBotPreset !== undefined && !isBotPresetUnplayable(preferredBotPreset)) ||
    (preferredBotRandomSet !== undefined && !preferredBotRandomSet.decks.every(isBotPresetUnplayable));
  const botDeckId = preferredBotDeckPlayable ? preferredBotDeckId : "";
  const customBotDeck =
    vsBot && botDeckId.startsWith("mine:") ? decks.find((deck) => deck.id === botDeckId.slice(5)) : undefined;
  const botPreview = vsBot
    ? (customBotDeck ?? FAMOUS_DECK_GROUPS.flatMap((group) => group.decks).find((deck) => deck.id === botDeckId))
    : undefined;
  const betaCards = useMemo(
    () =>
      active
        ? [
            ...new Set([
              ...active.mainDeck,
              ...active.eggDeck,
              ...(customBotDeck?.mainDeck ?? []),
              ...(customBotDeck?.eggDeck ?? []),
            ]),
          ].filter((cardId) => isBetaCard(cardId, format))
        : [],
    [active, customBotDeck, format],
  );
  const betaEnabled = betaQueueMode && !randomSelected && betaCards.length > 0;
  const betaPeriod = useMemo(() => allCards().some((card) => isBetaOnlyCard(card)), []);
  // While a set is in preview, a deck without its cards may still join the beta queue on request.
  const betaOptional = betaPeriod && betaQueueMode && (randomSelected || betaCards.length === 0);
  const betaOptedIn = betaOptional && betaQueueChosen;
  const deckLegal =
    !!active &&
    active.mainDeck.length === 50 &&
    active.eggDeck.length <= 5 &&
    deckLegality(active, { unlimited, format }).legal &&
    banViolations.length === 0 &&
    pairViolations.length === 0 &&
    (betaCards.length === 0 || betaAllowed);
  const randomPool = useMemo(
    () => randomDeckPool(decks, randomPoolScope, betaAllowed, unlimited, format),
    [decks, randomPoolScope, betaAllowed, unlimited, format],
  );
  const localRandomPoolLabel = t(randomPool.length === 1 ? "lobby.randomPoolOne" : "lobby.randomPool", {
    count: randomPool.length,
  });
  const randomPoolLabel = randomPoolScope === "all" ? t("lobby.randomCommunityPool") : localRandomPoolLabel;
  useEffect(() => {
    setRandomDrawing(false);
    setRandomError(false);
    return () => {
      randomDrawVersion.current += 1;
    };
  }, [mode, format, randomPoolScope, randomSelected, betaAllowed, usingCustom]);
  const cooldownActive =
    mode === LobbyMode.CASUAL.value &&
    typeof matchmakingCooldownUntil === "number" &&
    matchmakingCooldownUntil > Date.now();
  const selectionLegal =
    !cooldownActive &&
    !randomDrawing &&
    (randomSelected ? randomPoolScope === "all" || randomPool.length > 0 : deckLegal) &&
    (!privateGuest || !!privateRoom || guestRules?.code === guestCode) &&
    (!customBotDeck || deckLegality(customBotDeck, { unlimited, format }).legal);
  const selectDeck = useCallback(
    (deckId: string) => {
      setRandomSelected(false);
      onSelectDeck(deckId);
    },
    [onSelectDeck],
  );
  const start = useCallback(
    async (startMode: StartMode, code?: string, requestedBotDeckId?: string, requestedBetaBattleMode?: boolean) => {
      function submitMatch(...args: Parameters<typeof onStart>): void {
        if (args[0] === "bot") {
          onStart(args[0], args[1], args[2], args[3], args[4], args[5], args[6], {
            ...botSettings,
            ...(openingHand.length > 0 ? { openingHand } : {}),
          });
          return;
        }
        onStart(...args);
      }
      if (randomSelected) {
        if (randomDrawing) return;
        const drawVersion = ++randomDrawVersion.current;
        setRandomDrawing(true);
        setRandomError(false);
        const pool = startMode === "ranked" ? randomPool.filter((deck) => !deckHasBetaCards(deck)) : randomPool;
        const drawnId = randomDeckId(pool);
        let drawn = pool.find((deck) => deck.id === drawnId);
        try {
          if (randomPoolScope === "all") {
            const result = await communityApi.randomDeck({
              format,
              betaAllowed: startMode !== "ranked" && betaAllowed,
            });
            if (result.deck && Math.random() * (pool.length + result.eligibleCount) < result.eligibleCount)
              drawn = communityDeckListing(result.deck);
          }
        } catch {
          if (drawVersion === randomDrawVersion.current) setRandomError(true);
          return;
        } finally {
          if (drawVersion === randomDrawVersion.current) setRandomDrawing(false);
        }
        if (drawVersion !== randomDrawVersion.current) return;
        if (!drawn) {
          setRandomError(true);
          return;
        }
        const betaBattleMode = betaQueueMode && deckHasBetaCards(drawn, format) ? true : requestedBetaBattleMode;
        const queueMode = betaBattleMode && startMode === "casual" ? "beta" : startMode;
        submitMatch(
          queueMode,
          code,
          requestedBotDeckId,
          betaBattleMode,
          drawn.community ? drawn : drawn.id,
          ...(unlimited && queueMode !== "unlimited" ? ([true] as const) : []),
        );
        return;
      }
      const selectedDeckId = active?.id;
      if (!selectedDeckId) return;
      if (unlimited && startMode !== "unlimited") {
        submitMatch(startMode, code, requestedBotDeckId, requestedBetaBattleMode, undefined, true);
      } else if (requestedBetaBattleMode !== undefined) {
        submitMatch(startMode, code, requestedBotDeckId, requestedBetaBattleMode);
      } else if (requestedBotDeckId !== undefined) {
        submitMatch(startMode, code, requestedBotDeckId);
      } else if (code !== undefined) {
        submitMatch(startMode, code);
      } else {
        submitMatch(startMode);
      }
    },
    [
      active?.id,
      betaQueueMode,
      onStart,
      botSettings,
      openingHand,
      randomPool,
      randomSelected,
      customBotDeck,
      unlimited,
      randomDrawing,
      randomPoolScope,
      format,
      betaAllowed,
    ],
  );
  const rankedDeckBlocked = randomSelected || Boolean(borrowedDeck);
  const rankedChoiceShown =
    !usingCustom &&
    mode === LobbyMode.CASUAL.value &&
    rankedEnabled &&
    rankedFormatEnabled &&
    !betaEnabled &&
    !betaOptedIn &&
    !manualMatch;
  const selectedRankedQueue = rankedChoiceShown && rankedQueue && !rankedDeckBlocked && !alysionFormat;
  const rankedWantsAlysionSwap = rankedChoiceShown && rankedQueue && !rankedDeckBlocked && alysionFormat;
  useEffect(() => {
    if (rankedWantsAlysionSwap && rankedFallbackFormat) changeFormat(rankedFallbackFormat);
  }, [rankedWantsAlysionSwap, rankedFallbackFormat]);
  const rankedStart = useRankedQueueStart({ onStart: () => void start("ranked") });
  function chooseRankedQueue(ranked: boolean) {
    setRankedQueue(ranked);
    rankedStart.clearSignInRequired();
  }
  const launch: LaunchAction =
    mode === "private" && privateRoom
      ? {
          label: t(privateRoom.host ? "lobby.reopenRoom" : "lobby.rejoinRoom"),
          shortLabel: t(privateRoom.host ? "redesign.play.short.reopen" : "redesign.play.short.rejoin"),
          icon: Icons.Swords,
          disabled: !selectionLegal,
          onClick: () => start(privateRoom.host ? "private_host" : "private_guest", privateRoom.code),
        }
      : mode === "private" && privateSub === "create"
        ? {
            label: t("lobby.createRoom"),
            shortLabel: t("lobby.create"),
            icon: Icons.Link2,
            disabled: !selectionLegal,
            onClick: () => start("private_host"),
          }
        : mode === "private"
          ? {
              label: t("lobby.joinRoom"),
              shortLabel: t("lobby.join"),
              icon: Icons.LogIn,
              disabled: !selectionLegal || roomCodeInput.length < 4,
              onClick: () => start("private_guest", roomCodeInput),
            }
          : vsBot
            ? {
                label: t("lobby.playVsBot"),
                shortLabel: t("redesign.play.short.bot"),
                icon: Icons.Bot,
                disabled: !selectionLegal,
                onClick: () => start("bot", undefined, botDeckId || undefined),
              }
            : betaEnabled || betaOptedIn
              ? {
                  label: t("lobby.enterQueue"),
                  shortLabel: t("redesign.play.short.queue"),
                  beta: true,
                  icon: Icons.Swords,
                  disabled: !selectionLegal,
                  onClick: () =>
                    betaEnabled ? setBetaConfirmationOpen(true) : start("beta", undefined, undefined, true),
                }
              : selectedRankedQueue
                ? {
                    label: t("ranked.queue.enterRanked"),
                    shortLabel: t("ranked.queue.ranked"),
                    icon: Icons.Trophy,
                    disabled: !selectionLegal,
                    onClick: () => void rankedStart.request(),
                  }
                : {
                    label: t("lobby.enterQueue"),
                    shortLabel: t("redesign.play.short.queue"),
                    icon: Icons.Swords,
                    disabled: !selectionLegal,
                    onClick: () => start(unlimited ? "unlimited" : "casual"),
                  };
  const deckStatus = deckLegal
    ? { tone: "legal", label: t("redesign.play.legal") }
    : pairViolations.length > 0 || banViolations.length > 0
      ? { tone: "banned", label: t("redesign.play.banlistIssue") }
      : { tone: "draft", label: t("redesign.play.draft") };
  const modeTitle = MODES.find((m) => m.key === mode)?.title;

  const matchSummary = (
    <div className="lobby-setup__summary" aria-label={t("redesign.play.setupTitle")}>
      {selectedRankedQueue && rankedFormats.length > 1 ? (
        <RankedFormatChoice options={rankedFormats} value={format} onChange={changeFormat} />
      ) : (
        <span>{deckFormatLabel(format, t)}</span>
      )}
      {gameMode === GameMode.MANUAL.value || guestRules?.gameMode === GameMode.MANUAL.value ? (
        <span>{t("manual.title")}</span>
      ) : null}
      {!privateGuest && !privateRoom ? (
        <>
          {selectedRankedQueue && rankedBestOfOptions.length > 1 ? (
            <RankedBestOfChoice options={rankedBestOfOptions} value={rankedBestOf} onChange={changeRankedBestOf} />
          ) : (
            <span>
              <Icons.Trophy size={14} />{" "}
              {t(
                selectedRankedQueue || manualMatch || vsBot || bestOf === 1
                  ? "lobby.format.bestOf1"
                  : "lobby.format.bestOf3",
              )}
            </span>
          )}
          <span>
            <Icons.Clock size={14} />{" "}
            {t(
              selectedRankedQueue || (!manualMatch && !vsBot && timer.matchTimer)
                ? "lobby.timer.enabled"
                : "redesign.play.timerOff",
            )}
          </span>
        </>
      ) : null}
    </div>
  );
  const queueCounts = useMatchQueueCounts({ enabled: !usingCustom && mode === LobbyMode.CASUAL.value });
  const queueSelection = getMatchQueueSelection({
    options: {
      gameMode: manualMatch ? GameMode.MANUAL.value : GameMode.AUTOMATIC.value,
      ranked: selectedRankedQueue,
      betaBattleMode: betaEnabled || betaOptedIn,
      format,
      unlimited,
      matchTimer: timer.matchTimer,
      bestOf: selectedRankedQueue ? rankedBestOf : bestOf,
      allowRollback,
    },
  });
  const queueActivity =
    mode === LobbyMode.CASUAL.value && queueCounts ? (
      <MatchQueueActivitySummary className="lobby-queue-activity" counts={queueCounts} selection={queueSelection} />
    ) : null;
  function applyQueueSettings(selection: MatchQueueSelection) {
    const manual = selection.queue === MatchQueue.MANUAL.value;
    setRankedQueue(false);
    onGameModeChange?.(manual ? GameMode.MANUAL.value : GameMode.AUTOMATIC.value);
    changeFormat(selection.format);
    setBetaQueueChosen(selection.queue === MatchQueue.BETA.value);
    if (manual) {
      return;
    }
    changeTimer({ ...timer, matchTimer: selection.matchTimer });
    changeBestOf(selection.bestOf);
    onAllowRollbackChange?.(selection.allowRollback);
  }
  function challengeQueue(selection: MatchQueueSelection) {
    applyQueueSettings(selection);
    setPendingChallengeKey(getMatchQueueKey(selection));
  }
  const queueChallengeHandled = useRef(false);
  useEffect(() => {
    if (!queueChallenge || queueChallengeHandled.current) {
      return;
    }
    queueChallengeHandled.current = true;
    onQueueChallengeHandled?.();
    setCustomSelected(false);
    setMode(LobbyMode.CASUAL.value);
    challengeQueue(queueChallenge);
  });
  useEffect(() => {
    if (!pendingChallengeKey) {
      return;
    }
    setPendingChallengeKey(undefined);
    if (getMatchQueueKey(queueSelection) !== pendingChallengeKey || !selectionLegal) {
      return;
    }
    if (queueSelection.queue === MatchQueue.BETA.value) {
      if (betaEnabled) {
        setBetaConfirmationOpen(true);
      } else {
        void start("beta", undefined, undefined, true);
      }
      return;
    }
    void start(unlimited ? "unlimited" : "casual");
  }, [pendingChallengeKey, queueSelection, selectionLegal, betaEnabled, start, unlimited]);

  if (privateSealed) {
    return (
      <Suspense fallback={<p role="status">{t("sealed.loading")}</p>}>
        <PrivateSealed
          displayName={player.name}
          onClose={() => {
            setPrivateSealed(false);
            setSealedFormat(false);
            setMode(LobbyMode.PRIVATE.value);
          }}
          onStartGame={onStartPrivateSealedGame}
        />
      </Suspense>
    );
  }
  const setupHeader = (
    <div className="lobby-setup__header">
      <h2 id="lobby-setup-title" className="lobby-setup__title">
        {t("redesign.play.setupTitle")}
      </h2>
      {!privateGuest && !privateRoom ? (
        <GameFormatSwitch
          value={format}
          onChange={(next) => {
            if (usingCustom) {
              setCustomSelected(false);
              if (customPlay?.target) customPlay.navigate({ screen: "lobby", lobbyMode: mode });
            }
            changeFormat(next);
          }}
          custom={
            customPlay && !customPlay.inviteOnly && !challengeFriendName && !invitedRoomCode
              ? {
                  active: usingCustom,
                  onSelect: () => setCustomSelected(true),
                }
              : undefined
          }
          size="compact"
          alysionLockedReason={selectedRankedQueue ? t("deckFormat.alysionNoRanked") : undefined}
        />
      ) : null}
    </div>
  );
  const customMode =
    mode === LobbyMode.PRACTICE.value
      ? CustomPlayMode.BOT.value
      : mode === LobbyMode.PRIVATE.value
        ? customPlay?.target?.mode === CustomPlayMode.PRIVATE_MANUAL.value
          ? CustomPlayMode.PRIVATE_MANUAL.value
          : CustomPlayMode.PRIVATE_AUTOMATIC.value
        : CustomPlayMode.QUEUE.value;
  return (
    <main className="aegis-page play-page lobby-page">
      <div className="aegis-page__wrap">
        <PlayHeader
          activeTab={PlayTab.MATCH.value}
          rankedEnabled={rankedEnabled}
          liveMatchCount={liveMatchCount}
          onNav={onNav}
        />
        <div className="lobby-content">
          {challengeFriendName ? (
            <Alert
              className="lobby-challenge"
              tone="info"
              title={t("friends.challengeBanner.title", { name: challengeFriendName })}
            >
              <p>{t("friends.challengeBanner.body", { name: challengeFriendName })}</p>
              <Button size="sm" variant="ghost" icon={Icons.X} onClick={onCancelChallenge}>
                {t("friends.challengeBanner.cancel")}
              </Button>
            </Alert>
          ) : null}
          {randomError ? <Alert tone="danger">{t("lobby.randomFailed")}</Alert> : null}
          {randomDrawing ? <p role="status">{t("lobby.randomDrawing")}</p> : null}
          {usingCustom ? <div className="lobby-custom-launch" ref={setCustomLaunchSlot} /> : null}
          {!sealedSetup && !usingCustom ? (
            <Panel as="section" className="lobby-active-strip" aria-label={t("lobby.battleDeck")}>
              {randomSelected ? (
                <div className="lobby-active-strip__jump">
                  <span className="lobby-active-strip__thumb lobby-active-strip__thumb--mystery">
                    <Icons.Dices size={22} />
                  </span>
                  <span className="lobby-active-strip__text">
                    <span className="lobby-active-strip__eyebrow">{t("lobby.battleDeck")}</span>
                    <span className="lobby-active-strip__name">{t("lobby.randomDeck")}</span>
                    <span className="lobby-active-strip__meta">{randomPoolLabel}</span>
                  </span>
                </div>
              ) : active ? (
                <button type="button" className="lobby-active-strip__jump" onClick={scrollToActiveDeckCard}>
                  <span className="lobby-active-strip__thumb">
                    <CoverThumb
                      key={displayCoverCard(active)}
                      coverCardId={displayCoverCard(active)}
                      artId={displayCoverArt(active)}
                      sigilColor={active.color}
                      sigilSize={22}
                    />
                  </span>
                  <span className="lobby-active-strip__text">
                    <span className="lobby-active-strip__eyebrow">{t("lobby.battleDeck")}</span>
                    <span className="lobby-active-strip__name">{active.name}</span>
                    <span className="lobby-active-strip__meta">
                      <DeckColorDots deck={active} />
                      <span className="lobby-active-strip__counts">
                        {t("redesign.play.deckCounts", { main: active.mainDeck.length, egg: active.eggDeck.length })}
                      </span>
                      <span className="lobby-active-strip__status" data-tone={deckStatus.tone}>
                        {deckLegal ? <Icons.Check size={13} /> : null}
                        {deckStatus.label}
                      </span>
                      {!manualMatch &&
                      bestOf === 3 &&
                      (mode === "casual" || (mode === "private" && privateSub === "create")) ? (
                        <span className="lobby-timer-summary">
                          <Icons.Trophy size={13} /> {t("lobby.format.enabled")}
                        </span>
                      ) : null}
                      {!manualMatch &&
                      timer.matchTimer &&
                      (mode === "casual" || (mode === "private" && privateSub === "create")) ? (
                        <span className="lobby-timer-summary">
                          <Icons.Clock size={13} /> {t("lobby.timer.enabled")}
                        </span>
                      ) : null}
                      {activeIsPreset ? (
                        <span className="lobby-active-strip__source">
                          {t("lobby.presetSource", { collection: activeCollection })}
                        </span>
                      ) : activeIsBorrowed ? (
                        <span className="lobby-active-strip__source">
                          {active.id.startsWith("provider-")
                            ? active.blurb
                            : t("community.lobbySource", { name: active.blurb })}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>
              ) : (
                <div className="lobby-active-strip__jump">
                  <span className="lobby-active-strip__text">
                    <span className="lobby-active-strip__eyebrow">{t("lobby.battleDeck")}</span>
                    <span className="lobby-active-strip__name">{t("lobby.noDeckSelected")}</span>
                  </span>
                </div>
              )}
              <div className="lobby-active-strip__tools">
                {!randomSelected && active && activeIsPreset ? (
                  <>
                    <IconButton
                      className="lobby-deck-action"
                      variant="ghost"
                      size="sm"
                      label={t("lobby.viewList")}
                      title={t("lobby.viewList")}
                      onClick={() => setViewedDeck(active)}
                    >
                      <Icons.Eye size={16} />
                    </IconButton>
                    <IconButton
                      className="lobby-deck-action"
                      variant="ghost"
                      size="sm"
                      label={t("lobby.copyPreset")}
                      title={t("lobby.copyPreset")}
                      onClick={() => onCopyDeck(active)}
                    >
                      <Icons.Copy size={16} />
                    </IconButton>
                  </>
                ) : !randomSelected && active && activeIsBorrowed ? (
                  <IconButton
                    className="lobby-deck-action"
                    variant="ghost"
                    size="sm"
                    label={t("lobby.copyPreset")}
                    title={t("lobby.copyPreset")}
                    onClick={() => onCopyDeck(active)}
                  >
                    <Icons.Copy size={16} />
                  </IconButton>
                ) : null}
                <IconButton
                  className="lobby-deck-action"
                  variant="ghost"
                  size="sm"
                  label={t("nav.decks")}
                  title={t("nav.decks")}
                  onClick={() => onNav("deck")}
                >
                  <Icons.FileText size={16} />
                </IconButton>
              </div>
              {!randomSelected && !active ? (
                <Button size="sm" variant="secondary" icon={Icons.Plus} onClick={() => onNav("deck")}>
                  {t("lobby.buildDeck")}
                </Button>
              ) : null}
              {rankedChoiceShown ? (
                <RankedQueueSwitch
                  ranked={selectedRankedQueue}
                  rankedAvailable={signedIn === true && !rankedDeckBlocked}
                  rankedUnavailableReason={t(rankedDeckBlocked ? "ranked.season.savedDeck" : "ranked.signInToEnable")}
                  onRankedChange={chooseRankedQueue}
                />
              ) : null}
              {launch ? (
                <div className="lobby-launch">
                  <Button
                    icon={launch.icon}
                    disabled={launch.disabled}
                    aria-label={launch.beta ? t("lobby.enterBetaQueue") : launch.label}
                    onClick={launch.onClick}
                  >
                    <span className="lobby-launch__label">{launch.label}</span>
                    <span className="lobby-launch__short" aria-hidden="true">
                      {launch.shortLabel}
                    </span>
                  </Button>
                  {launch.beta ? (
                    <span className="lobby-launch__beta" aria-hidden="true">
                      {t("beta.tag")}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </Panel>
          ) : null}

          <header className="lobby-header">
            <h2 className="lobby-header__title">{t("lobby.title")}</h2>
            <div className="lobby-header__actions">
              <Button variant="ghost" icon={Icons.GraduationCap} onClick={() => onNav("learn")}>
                {t("learn.lobbyButton")}
              </Button>
              <Button variant="ghost" icon={Icons.BookOpen} onClick={() => onNav("story")}>
                {t("story.title")}
              </Button>
              <Button
                className="lobby-spectator-action"
                variant="ghost"
                icon={Icons.Eye}
                onClick={() => onNav("watch")}
              >
                {t("spectator.title")}
                {liveMatchCount !== undefined ? (
                  <span className="lobby-live-count" data-live={liveMatchCount > 0 || undefined}>
                    <span className="lobby-live-count__dot" aria-hidden="true" />
                    <span aria-hidden="true">{liveMatchCount}</span>
                    <span className="lobby-live-count__label">
                      {t("spectator.liveCount", { count: liveMatchCount })}
                    </span>
                  </span>
                ) : null}
              </Button>
            </div>
          </header>

          <div className="lobby-modes" role="group" aria-label={t("lobby.title")}>
            {MODES.map((m) => {
              const sel = mode === m.key;
              const Icon = m.icon;
              return (
                <button
                  type="button"
                  key={m.key}
                  className={`lobby-mode${sel ? " is-selected" : ""}`}
                  disabled={!m.available}
                  aria-pressed={sel}
                  onClick={() => {
                    if (!m.available || sel) return;
                    if (usingCustom && customPlay?.inviteOnly) {
                      customPlay.navigate({ screen: "lobby", lobbyMode: m.key });
                      return;
                    }
                    setMode(m.key);
                  }}
                >
                  <span className="lobby-mode__icon">
                    <Icon size={20} />
                  </span>
                  <span className="lobby-mode__text">
                    <span className="lobby-mode__title">{m.title}</span>
                    <span className="lobby-mode__description">{m.desc}</span>
                  </span>
                  <span className="lobby-mode__meta">
                    <Icons.Clock size={12} />
                    {m.meta}
                  </span>
                  {sel ? <Icons.CircleCheck className="lobby-mode__selected-mark" size={20} /> : null}
                </button>
              );
            })}
          </div>

          {usingCustom && customPlay ? (
            <Suspense fallback={<section className="lobby-setup">{setupHeader}</section>}>
              <CustomMatchSetup
                {...customPlay}
                launchSlot={customLaunchSlot}
                target={{
                  kind: "play",
                  ...customPlay.target,
                  mode: customMode,
                  roomCode: mode === LobbyMode.PRIVATE.value ? customPlay.target?.roomCode : undefined,
                }}
              >
                {setupHeader}
              </CustomMatchSetup>
            </Suspense>
          ) : null}
          {!usingCustom && sealedSetup ? (
            <section className="lobby-setup" aria-labelledby="sealed-setup-title">
              <h2 id="sealed-setup-title" className="lobby-setup__title">
                {t("redesign.play.setupTitle")}
              </h2>
              <details className="lobby-advanced" open>
                <summary>{t("redesign.play.advancedSettings")}</summary>
                <DeckFormatSelector
                  value={format}
                  onChange={changeFormat}
                  showAlysion={false}
                  allowSealed
                  sealed
                  onSealedChange={setSealedFormat}
                />
              </details>
              <Suspense fallback={<p role="status">{t("sealed.loading")}</p>}>
                <PrivateSealed
                  embedded
                  displayName={player.name}
                  onClose={() => setSealedFormat(false)}
                  onStartGame={onStartPrivateSealedGame}
                  initialSub={privateSub}
                  onEntered={() => setPrivateSealed(true)}
                />
              </Suspense>
            </section>
          ) : null}
          {!usingCustom && !sealedSetup ? (
            <>
              <section className="lobby-setup" aria-labelledby="lobby-setup-title" ref={matchSetup}>
                {setupHeader}
                <div className="lobby-setup__notices">
                  <p className="lobby-setup__notice">
                    {randomSelected ? (
                      t("lobby.randomQueueNotice")
                    ) : active ? (
                      <>
                        {t("lobby.queueNoticePrefix")}
                        <strong>{selectedRankedQueue ? t("ranked.queue.ranked") : modeTitle}</strong>
                        {t("lobby.queueNoticeSuffix", { deck: active.name })}
                      </>
                    ) : (
                      t("lobby.buildFirst")
                    )}
                  </p>
                  {betaEnabled ? (
                    <Alert className="lobby-alert" tone="warning" title={t("lobby.betaBattleMode")}>
                      {t("lobby.betaBattleHint")}
                    </Alert>
                  ) : null}
                  {betaCards.length > 0 && !betaAllowed ? (
                    <Alert className="lobby-alert" tone="warning" title={t("lobby.betaRequiredTitle")}>
                      {t("lobby.betaRequiredHint")}
                    </Alert>
                  ) : null}
                  {active && deckLegality(active, { format }).formatViolations.length > 0 ? (
                    <Alert tone="warning">
                      {t("deckFormat.violations", { count: deckLegality(active, { format }).formatViolations.length })}
                    </Alert>
                  ) : null}
                  {banViolations.length > 0 ? (
                    <Alert className="lobby-alert" tone="danger" title={t("lobby.banlistTitle")}>
                      {banViolations.map(({ id, n, cap }) => (
                        <div key={id}>{t("lobby.banlistRow", { cardId: id, count: n, cap })}</div>
                      ))}
                    </Alert>
                  ) : null}
                  {pairViolations.length > 0 ? (
                    <Alert className="lobby-alert" tone="danger" title={t("lobby.pairTitle")}>
                      {pairViolations.map(([a, b]) => (
                        <div key={`${a}-${b}`}>
                          {t("lobby.pairRow", {
                            a: getCardName(a),
                            b: getCardName(b),
                          })}
                        </div>
                      ))}
                    </Alert>
                  ) : null}
                </div>
                <div className="lobby-setup__controls">
                  {launch ? (
                    <div className="lobby-setup__rules">
                      {matchSummary}
                      {queueActivity}
                      {mode === LobbyMode.CASUAL.value ? (
                        <MatchmakingCooldownBanner cooldownUntil={matchmakingCooldownUntil} />
                      ) : null}
                    </div>
                  ) : null}
                  {mode === "private" && (privateGuest || privateRoom) ? (
                    <div>
                      <p className="lobby-timer-hint">{t("lobby.timer.guestHint")}</p>
                      <p role="status">
                        {privateRoom || guestRules?.code === guestCode
                          ? t("lobby.hostBanlist", {
                              mode: format === "standard" ? t("lobby.standardBanlist") : deckFormatLabel(format, t),
                            })
                          : t(guestLookupFailed ? "lobby.roomLookupFailed" : "lobby.roomRulesPending")}
                      </p>
                      {!privateRoom &&
                      guestRules?.code === guestCode &&
                      guestRules.gameMode !== GameMode.MANUAL.value ? (
                        <p role="status">
                          {t("lobby.turnOrder.guest", { order: t(`lobby.turnOrder.${guestRules.turnOrder}`) })}
                        </p>
                      ) : null}
                      {!privateRoom && guestRules?.code === guestCode && guestRules.spectatorsSeeHands ? (
                        <p role="status">{t("lobby.spectatorHands.guest")}</p>
                      ) : null}
                      {!privateRoom && guestRules?.code === guestCode && guestRules.spectatorsCanChat ? (
                        <p role="status">{t("lobby.spectatorChat.guest")}</p>
                      ) : null}
                    </div>
                  ) : null}
                  {mode === "private" && privateRoom ? (
                    <PrivateRoomPanel t={t} room={privateRoom} onLeave={() => onLeavePrivateRoom?.()} />
                  ) : mode === "private" ? (
                    <PrivateSidebar
                      t={t}
                      sub={privateSub}
                      onSub={setPrivateSub}
                      roomCode={roomCodeInput}
                      onRoomCode={setRoomCodeInput}
                    />
                  ) : rankedChoiceShown ? (
                    <RankedQueueNotes
                      ranked={selectedRankedQueue}
                      bestOf={rankedBestOf}
                      signedIn={signedIn}
                      rankedDisabled={rankedDeckBlocked}
                      signInRequired={rankedStart.signInRequired}
                      onOpenSettings={() => onNav("settings")}
                    />
                  ) : null}
                </div>
                {vsBot ? <BotOpponentPreview deck={botPreview} settings={botSettings} /> : null}
                <details className="lobby-advanced">
                  <summary>
                    <Icons.Settings size={18} className="lobby-advanced__icon" />
                    <span className="lobby-advanced__label">
                      <strong>{t("redesign.play.advancedSettings")}</strong>
                      <small>{t("redesign.play.advancedSettingsHint")}</small>
                    </span>
                    <Icons.ChevronDown size={18} className="lobby-advanced__chevron" />
                  </summary>
                  <div className="lobby-advanced__content">
                    {!privateGuest || privateRoom || guestRules?.code === guestCode || guestCode.length !== 6 ? (
                      <DeckFormatSelector
                        value={format}
                        onChange={changeFormat}
                        disabled={
                          (mode === "private" && !!privateRoom) || (privateGuest && guestRules?.code === guestCode)
                        }
                        showAlysion={false}
                        allowSealed={mode === LobbyMode.PRIVATE.value && !privateRoom}
                        onSealedChange={setSealedFormat}
                      />
                    ) : null}
                    <div className="lobby-setup__body">
                      <div className="lobby-setup__column">
                        {mode === "casual" ||
                        vsBot ||
                        (mode === "private" && privateSub === "create" && !privateRoom) ? (
                          <div className="lobby-match-rules">
                            {!vsBot ? <GameModeSwitch value={gameMode} onChange={onGameModeChange} /> : null}
                            {mode === "private" ? (
                              <>
                                <GuestApprovalSettings
                                  enabled={requireGuestApproval}
                                  onChange={onRequireGuestApprovalChange ?? (() => {})}
                                />
                                <SpectatorSettings
                                  setting="spectatorHands"
                                  enabled={spectatorsSeeHands}
                                  onChange={onSpectatorsSeeHandsChange ?? (() => {})}
                                />
                                <SpectatorSettings
                                  setting="spectatorChat"
                                  enabled={spectatorsCanChat}
                                  onChange={onSpectatorsCanChatChange ?? (() => {})}
                                />
                              </>
                            ) : null}
                            {gameMode !== GameMode.MANUAL.value ? (
                              <RollbackSettings
                                enabled={allowRollback}
                                onChange={onAllowRollbackChange ?? (() => {})}
                              />
                            ) : null}
                            {!vsBot && gameMode !== GameMode.MANUAL.value ? (
                              <>
                                <MatchFormatSettings bestOf={bestOf} onChange={changeBestOf} />
                                {mode === "private" ? (
                                  <TurnOrderSettings turnOrder={turnOrder} onChange={onTurnOrderChange ?? (() => {})} />
                                ) : null}
                                <MatchTimerSettings
                                  options={timer}
                                  onChange={changeTimer}
                                  privateRoom={mode === "private"}
                                />
                              </>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                      <div className="lobby-setup__column">
                        {vsBot ? (
                          <div className="lobby-bot-deck">
                            <label htmlFor="lobby-bot-difficulty">{t("bot.difficulty.label")}</label>
                            <select
                              id="lobby-bot-difficulty"
                              className="lobby-bot-deck-select"
                              value={botSettings.botDifficulty}
                              onChange={(event) => {
                                const value = event.target.value;
                                if (isBotDifficulty(value)) {
                                  setBotSettings((current) => ({ ...current, botDifficulty: value }));
                                }
                              }}
                            >
                              {Object.values(BotDifficulty).map((entry) => (
                                <option key={entry.value} value={entry.value}>
                                  {t(`bot.difficulty.${entry.value}`)}
                                </option>
                              ))}
                            </select>
                            <label htmlFor="lobby-bot-style">{t("bot.style.label")}</label>
                            <select
                              id="lobby-bot-style"
                              className="lobby-bot-deck-select"
                              value={botSettings.botStyle}
                              onChange={(event) => {
                                const value = event.target.value;
                                if (isBotStyle(value)) {
                                  setBotSettings((current) => ({ ...current, botStyle: value }));
                                }
                              }}
                            >
                              {Object.values(BotStyle).map((entry) => (
                                <option key={entry.value} value={entry.value}>
                                  {t(`bot.style.${entry.value}`)}
                                </option>
                              ))}
                            </select>
                            {SECURITY_SIDES.map((side) => (
                              <Fragment key={side.key}>
                                <label htmlFor={`lobby-${side.key}`}>{t(side.label)}</label>
                                <select
                                  id={`lobby-${side.key}`}
                                  className="lobby-bot-deck-select"
                                  value={botSettings.handicap?.[side.key] ?? SECURITY_STACK_SIZE}
                                  onChange={(event) =>
                                    setBotSettings((current) => ({
                                      ...current,
                                      handicap: withSecurityCount({
                                        handicap: current.handicap,
                                        side: side.key,
                                        count: Number(event.target.value),
                                      }),
                                    }))
                                  }
                                >
                                  {SECURITY_COUNTS.map((count) => (
                                    <option key={count} value={count}>
                                      {count}
                                    </option>
                                  ))}
                                </select>
                              </Fragment>
                            ))}
                            {active && !randomSelected ? (
                              <>
                                <span id="lobby-opening-hand-label" className="lobby-bot-deck__label">
                                  {t("openingHand.label")}
                                </span>
                                <button
                                  type="button"
                                  id="lobby-opening-hand"
                                  className="lobby-bot-deck-select lobby-opening-hand"
                                  aria-labelledby="lobby-opening-hand-label lobby-opening-hand"
                                  aria-haspopup="dialog"
                                  onClick={() => setHandPickerOpen(true)}
                                >
                                  {openingHand.length > 0
                                    ? t("openingHand.chosen", { count: openingHand.length })
                                    : t("openingHand.random")}
                                  <Icons.ChevronRight size={16} />
                                </button>
                              </>
                            ) : null}
                            <label htmlFor="lobby-bot-deck">{t("lobby.botDeck")}</label>
                            <select
                              id="lobby-bot-deck"
                              className="lobby-bot-deck-select"
                              value={botDeckId}
                              onChange={(event) => {
                                setPreferredBotDeckId(event.target.value);
                                saveBotDeckPreference(event.target.value);
                              }}
                            >
                              <option value="">{t("lobby.botDeckRandom")}</option>
                              <optgroup label={t("lobby.filterMine")}>
                                {decks.map((deck) => (
                                  <option
                                    key={deck.id}
                                    value={`mine:${deck.id}`}
                                    disabled={!deckLegality(deck, { unlimited, format }).legal}
                                  >
                                    {deck.name}
                                  </option>
                                ))}
                              </optgroup>
                              {FAMOUS_DECK_GROUPS.map((group) => (
                                <optgroup key={group.collection} label={group.collection}>
                                  <option
                                    value={`${RANDOM_SET_BOT_DECK_PREFIX}${group.collection}`}
                                    disabled={group.decks.every(isBotPresetUnplayable)}
                                  >
                                    {t("lobby.botDeckRandomSet", { set: group.collection })}
                                  </option>
                                  {group.decks.map((deck) => (
                                    <option key={deck.id} value={deck.id} disabled={isBotPresetUnplayable(deck)}>
                                      {deck.name}
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                          </div>
                        ) : null}
                        {betaOptional ? (
                          <label className="lobby-beta-option">
                            <input
                              type="checkbox"
                              checked={betaQueueChosen}
                              onChange={(event) => setBetaQueueChosen(event.target.checked)}
                            />
                            <span>
                              <strong>{t("lobby.betaQueueOption")}</strong>
                              <span className="lobby-beta-option__description">{t("lobby.betaQueueOptionHint")}</span>
                            </span>
                          </label>
                        ) : null}
                        {randomSelected ? (
                          <div className="lobby-random-pool">
                            <span id="lobby-random-pool-label">{t("lobby.randomPoolLabel")}</span>
                            <div role="group" aria-labelledby="lobby-random-pool-label">
                              {(["mine", "famous", "all"] as const).map((scope) => (
                                <button
                                  type="button"
                                  key={scope}
                                  className={randomPoolScope === scope ? "is-selected" : undefined}
                                  aria-pressed={randomPoolScope === scope}
                                  onClick={() => setRandomPoolScope(scope)}
                                >
                                  {t(
                                    `lobby.filter${scope === "mine" ? "Mine" : scope === "famous" ? "Famous" : "All"}`,
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                        {mode !== "private" ? (
                          <dl className="lobby-details">
                            {[
                              [t("lobby.format"), deckFormatLabel(format, t)],
                              [t("lobby.players"), vsBot ? t("lobby.playersBot") : t("lobby.playersHuman")],
                              [t("lobby.identity"), player.name],
                            ].map(([label, value]) => (
                              <div key={label} className="lobby-details__row">
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                              </div>
                            ))}
                          </dl>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </details>
              </section>

              <DeckPicker
                ownDecks={userDecks}
                format={format}
                activeDeckId={activeDeckId}
                randomSelected={randomSelected}
                randomPoolSize={randomPoolScope === "all" ? undefined : randomPool.length}
                onSelectRandom={() => setRandomSelected(true)}
                onSelectDeck={selectDeck}
                onCopyDeck={onCopyDeck}
                onUseProviderDeck={(deck) => {
                  setRandomSelected(false);
                  onUseProviderDeck?.(deck);
                }}
                onEditDeck={editDeck}
                onBuildDeck={buildDeck}
                onPickCommunityDeck={pickCommunityDeck}
                onOpenCommunityDeck={openCommunityDeck}
                accountId={accountId}
              />
            </>
          ) : null}
        </div>
      </div>
      {viewedDeck ? (
        <FamousDeckListDialog
          deck={viewedDeck}
          collection={
            FAMOUS_DECK_GROUPS.find((group) => group.decks.some((deck) => deck.id === viewedDeck.id))?.collection ?? ""
          }
          active={!randomSelected && viewedDeck.id === active?.id}
          onUse={() => {
            selectDeck(viewedDeck.id);
            setViewedDeck(null);
          }}
          onCopy={() => {
            onCopyDeck(viewedDeck);
            setViewedDeck(null);
          }}
          onClose={() => setViewedDeck(null)}
        />
      ) : null}
      {handPickerOpen && active ? (
        <OpeningHandPicker
          deck={active}
          initialHand={openingHand}
          onChoose={(hand) => {
            setChosenHand(hand);
            setHandPickerOpen(false);
          }}
          onClose={() => setHandPickerOpen(false)}
        />
      ) : null}
      {betaConfirmationOpen ? (
        <Dialog labelledBy="lobby-beta-confirm-title" onClose={() => setBetaConfirmationOpen(false)}>
          <h2 id="lobby-beta-confirm-title">{t("lobby.betaConfirmTitle")}</h2>
          <p>{t("lobby.betaConfirmHint", { deck: active?.name ?? "" })}</p>
          <div className="lobby-beta-confirm-actions">
            <Button variant="secondary" onClick={() => setBetaConfirmationOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => {
                setBetaConfirmationOpen(false);
                if (selectionLegal && betaEnabled) start("beta", undefined, undefined, true);
              }}
            >
              {t("common.confirm")}
            </Button>
          </div>
        </Dialog>
      ) : null}
      {rankedStart.confirming ? (
        <RankedConfirmDialog onCancel={rankedStart.cancel} onConfirm={rankedStart.confirm} />
      ) : null}
    </main>
  );
}

function PrivateRoomPanel({ t, room, onLeave }: { t: Translate; room: PrivateRoom; onLeave: () => void }) {
  return (
    <div className="lobby-private">
      <p className="lobby-private-room-code">{t("lobby.privateRoomCode", { code: room.code })}</p>
      <p className="lobby-private__hint">{t(room.host ? "lobby.reopenRoomHint" : "lobby.rejoinRoomHint")}</p>
      <Button size="sm" variant="secondary" icon={Icons.LogOut} onClick={onLeave}>
        {t("lobby.leaveRoom")}
      </Button>
    </div>
  );
}
