import type { PrivateSealedGameTicket } from "@aegis/shared/sealed/private/PrivateSealedContracts";
import { ConnectionSignal } from "@/design/ConnectionSignal";
import type { ReplayPosition } from "@aegis/shared/replays/practice/ReplayPosition";
import { ReplayPracticeOpponent } from "@/replays/practice/ReplayPracticeOpponent";
import { deckLegality } from "@aegis/shared/decks/legality";
import { RANDOM_SET_BOT_DECK_PREFIX } from "@aegis/shared/decks/randomSetBotDeckPrefix";
import { enqueueDeckMutation } from "@/account/decks/enqueueDeckMutation";
import { getDeletedDecks } from "@/account/decks/getDeletedDecks";
import { getSyncedDeckIds } from "@/account/decks/getSyncedDeckIds";
import { setDeckDeleted } from "@/account/decks/setDeckDeleted";
import { setDeckSynced } from "@/account/decks/setDeckSynced";
import { setSyncedDeckIds } from "@/account/decks/setSyncedDeckIds";
import { hasAccountCapability } from "@aegis/shared/account/hasAccountCapability";
import { highestAccountRole } from "@/account/roles/highestAccountRole";
import type { TournamentSpectateTarget } from "@/tournaments/TournamentSpectateTarget";
import { RankedScreen } from "@/ranked/RankedScreen";
import { HomeMatchQueue } from "@/home/HomeMatchQueue";
import { LobbyMode } from "@/screens/LobbyMode";
import type { MatchBestOf } from "@aegis/shared/matchFormat";
import type { MatchQueueSelection } from "@aegis/shared/matchmaking/MatchQueueSelection";
import { useRankedConfig } from "@/ranked/useRankedConfig";
import type { TournamentGameTicket } from "@aegis/shared/tournaments/TournamentGameTicket";
import { FriendsDrawer } from "@/messages/FriendsDrawer";
import { FriendsDrawerButton } from "@/messages/FriendsDrawerButton";
import { useQuickChatState } from "@/messages/useQuickChatState";
import { SocialNotice } from "@/social/SocialNotice";
import { SocialContext } from "@/social/SocialContext";
import { useSocialConnection } from "@/social/useSocialConnection";
import { SocialInvites } from "@/social/SocialInvites";
import type { Friend } from "@aegis/shared/friends/Friend";
import { FriendsScreen } from "@/friends/FriendsScreen";
import type { BotSettings } from "@aegis/shared/bot/BotSettings";
import { BotStyle } from "@aegis/shared/bot/BotStyle";
import { isOpeningHandInDeck } from "@aegis/shared/decks/openingHand/isOpeningHandInDeck";
import { GameMode } from "@aegis/shared/manual/GameMode";
import { PrivateTurnOrder } from "@aegis/shared/protocol/PrivateTurnOrder";
import { getStoryGuestToken } from "@/story/getStoryGuestToken";
import { LocalScenarioHelp } from "./dev/LocalScenarioHelp";
import { MATCH_TIMER_START_SECONDS } from "@aegis/shared";
import { spectatorCodeFromSearch } from "./roomInvite";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { installAudioLifecycle } from "./design/sound";
import { Stage, TopNav, type PlayerIdentity, type Screen } from "./design/primitives";
import { AegisEmblem } from "./design/AegisLogo";
import { PixelBackdrop } from "./design/PixelBackdrop";
import { colorKey, type ColorName } from "./design/theme";
import {
  copyDeckPreset,
  deckById,
  filterDeckToKnownCards,
  removeDeck,
  upsertDeck,
  type DeckListing,
} from "./game/decks";
import { selectableDecks } from "@/game/selectableDecks";
import { useFamousDecks } from "@/game/useFamousDecks";
import type { AegisJoinOptions } from "./net/types";
import type { SeriesGameTicket } from "./net/useRoom";
import type { PrivateRoom, StartMode } from "./screens/Lobby";
import { loadMatchFormatPreference } from "./screens/matchFormatPreference";
import { loadIdentity, saveIdentity, loadDecks, saveDecks, loadActiveDeckId, saveActiveDeckId } from "./identity";
import { accentForAvatar } from "./guest";
import { applyDarkMode, setDarkMode, systemTheme, useDarkMode } from "./design/darkMode";
import { setDeckEggSleeveId, setDeckSleeveId } from "./design/sleeve";
import { applyTextScale } from "./design/textScale";
import { I18nProvider, useTranslation } from "./i18n";
import { accountApi, type RemoteAccount } from "./account/client";
import { communityApi } from "./community/client";
import { SeriesDeckDialog } from "@/game/overlay/match/SeriesDeckDialog";
import { communityDeckListing } from "./community/communityDeckListing";
import { CommunitySection } from "@/community/CommunitySection";
import { ForumBoard } from "@aegis/shared/feedback/ForumBoard";
import { getCommunitySectionRoute } from "@/community/getCommunitySectionRoute";
import { usePreferencesSync } from "./account/usePreferencesSync";
import { setDeckFavorite } from "@/screens/favoriteDecks/setDeckFavorite";
import { CollectionTab } from "@/screens/CollectionTab";
import { LeaveMatchDialog } from "./game/screen/layout/LeaveMatchDialog";
import { PlayerMenu } from "./account/PlayerMenu";
import { MusicMenu } from "@/design/MusicMenu";
import { SOUND_SETTINGS_SECTION_ID } from "@/screens/soundSettingsSectionId";
import { NotificationBell } from "./notifications/NotificationBell";
import { useNotificationInbox } from "./notifications/useNotificationInbox";
import { NotificationsTab } from "./notifications/NotificationsTab";
import { pathForRoute, routeFromPathname, SCREEN_PATHS, type AppRoute } from "./routes";
import { getRulesChapterAnchor } from "@/learn/rules/getRulesChapterAnchor";
import { setPageMetadata } from "@/publicPages/setPageMetadata";
import { roomCodeFromSearch } from "./roomInvite";
import { isUiPreviewPath } from "./prototype/routes";
import { SEQUENTIAL_PACING_ENABLED } from "./features";
import { clearReconnectSession, loadReconnectSession } from "./net/reconnectSession";
import { setRoomTicketAccount } from "./net/roomAccount";
import { ClientErrorBoundary } from "@/clientErrors/ClientErrorBoundary";
import { createLazyComponent } from "@/net/createLazyComponent";
import { formatCustomBuildReference } from "@aegis/shared/customCards/formatCustomBuildReference";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { useCustomCardsConfiguration } from "@/customCards/configuration/useCustomCardsConfiguration";
import { CustomCardsScreens } from "@/customCards/CustomCardsScreens";
import { leaveGuard } from "@/customCards/editor/leave/leaveGuard";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { getLockedCustomCardsFallback } from "@/customCards/navigation/getLockedCustomCardsFallback";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { getCustomQueueOption } from "@/customCards/play/getCustomQueueOption";
import { getCustomMatchStartMode } from "@/customCards/play/getCustomMatchStartMode";

const TournamentsScreen = createLazyComponent({
  load: () => import("@/tournaments/TournamentsScreen"),
  pick: (module) => module.TournamentsScreen,
});

const ProfileScreen = createLazyComponent({
  load: () => import("./account/ProfileScreen"),
  pick: (module) => module.ProfileScreen,
});
const ReplaysScreen = createLazyComponent({
  load: () => import("./replays/ReplaysScreen"),
  pick: (module) => module.ReplaysScreen,
});
const PublicReplaysScreen = createLazyComponent({
  load: () => import("./replays/PublicReplaysScreen"),
  pick: (module) => module.PublicReplaysScreen,
});
const FeedbackScreen = createLazyComponent({
  load: () => import("./bugs/FeedbackScreen"),
  pick: (module) => module.FeedbackScreen,
});
const MyFeedbackPanel = createLazyComponent({
  load: () => import("./bugs/MyFeedbackPanel"),
  pick: (module) => module.MyFeedbackPanel,
});
const ForumScreen = createLazyComponent({
  load: () => import("./bugs/ForumScreen"),
  pick: (module) => module.ForumScreen,
});
const NotificationsScreen = createLazyComponent({
  load: () => import("./notifications/NotificationsScreen"),
  pick: (module) => module.NotificationsScreen,
});
const PrivacyScreen = createLazyComponent({
  load: () => import("./legal/PrivacyScreen"),
  pick: (module) => module.PrivacyScreen,
});
const Home = createLazyComponent({ load: () => import("./screens/Home"), pick: (module) => module.Home });
const Settings = createLazyComponent({ load: () => import("./screens/Settings"), pick: (module) => module.Settings });
const InterfaceThemeDialog = createLazyComponent({
  load: () => import("./design/InterfaceThemePicker"),
  pick: (module) => module.InterfaceThemeDialog,
});
const BugReportDialog = createLazyComponent({
  load: () => import("./bugs/BugReportDialog"),
  pick: (module) => module.BugReportDialog,
});
const ReleasesScreen = createLazyComponent({
  load: () => import("./releases/ReleasesScreen"),
  pick: (module) => module.ReleasesScreen,
});
const Login = createLazyComponent({ load: () => import("./screens/Login"), pick: (module) => module.Login });
const Lobby = createLazyComponent({ load: () => import("./screens/Lobby"), pick: (module) => module.Lobby });
const WatchScreen = createLazyComponent({
  load: () => import("./screens/WatchScreen"),
  pick: (module) => module.WatchScreen,
});
const Collection = createLazyComponent({
  load: () => import("./screens/Collection"),
  pick: (module) => module.Collection,
});
const DeckBuilder = createLazyComponent({
  load: () => import("./screens/DeckBuilder"),
  pick: (module) => module.DeckBuilder,
});
const CommunityScreen = createLazyComponent({
  load: () => import("./screens/community/CommunityScreen"),
  pick: (module) => module.CommunityScreen,
});
const RoadmapScreen = createLazyComponent({
  load: () => import("@/roadmap/RoadmapScreen"),
  pick: (module) => module.RoadmapScreen,
});
const GameScreen = createLazyComponent({
  load: () => import("./game/GameScreen"),
  pick: (module) => module.GameScreen,
});
const CardEffectsDemo = createLazyComponent({
  load: () => import("./dev/CardEffectsDemo"),
  pick: (module) => module.CardEffectsDemo,
});
const BoardShowcase = createLazyComponent({
  load: () => import("./dev/BoardShowcase"),
  pick: (module) => module.BoardShowcase,
});
const EffectPromptGallery = createLazyComponent({
  load: () => import("./dev/EffectPromptGallery"),
  pick: (module) => module.EffectPromptGallery,
});
const MotionReference = createLazyComponent({
  load: () => import("./dev/MotionReference"),
  pick: (module) => module.MotionReference,
});
const ArenaDemo = createLazyComponent({ load: () => import("./dev/ArenaDemo"), pick: (module) => module.ArenaDemo });
const BadgeLayoutLab = createLazyComponent({
  load: () => import("./dev/BadgeLayoutLab"),
  pick: (module) => module.BadgeLayoutLab,
});
const PackOpening = createLazyComponent({
  load: () => import("@/packOpening/PackOpening"),
  pick: (module) => module.PackOpening,
});
const UiPreview = createLazyComponent({
  load: () => import("./prototype/UiPreview"),
  pick: (module) => module.UiPreview,
});
const MobileComponentsLab = createLazyComponent({
  load: () => import("./dev/MobileComponentsLab"),
  pick: (module) => module.MobileComponentsLab,
});
const LearnScreen = createLazyComponent({
  load: () => import("@/learn/LearnScreen"),
  pick: (module) => module.LearnScreen,
});
const RulesScreen = createLazyComponent({
  load: () => import("@/learn/rules/RulesScreen"),
  pick: (module) => module.RulesScreen,
});
const StoryScreen = createLazyComponent({
  load: () => import("@/story/StoryScreen"),
  pick: (module) => module.StoryScreen,
});

export function isBoardShowcasePath(pathname: string): boolean {
  return /^\/dev\/board\/?$/i.test(pathname);
}

export function isEffectsLabPath(pathname: string): boolean {
  return /^\/dev\/effects-lab\/?$/i.test(pathname);
}

export function isMobileComponentsLabPath(pathname: string): boolean {
  return /^\/dev\/mobile\/?$/i.test(pathname);
}

export function cardEffectsLabCardId(pathname: string): string | undefined {
  const match = /^\/dev\/card-effects\/([^/]+)\/?$/i.exec(pathname);
  if (!match?.[1]) return undefined;
  try {
    return decodeURIComponent(match[1]).toUpperCase();
  } catch {
    return match[1].toUpperCase();
  }
}

function ScreenFallback() {
  const { t } = useTranslation();
  return (
    <div className="aegis-screen-fallback" role="status" aria-live="polite">
      <span className="aegis-screen-fallback__mark" aria-hidden="true">
        <span className="aegis-loading-mark" />
        <AegisEmblem size={36} />
      </span>
      {t("common.loading")}
    </div>
  );
}

const PROFILE_ROUTE: AppRoute = { screen: "settings", profile: true };

const DEFAULT_TIMER_OPTIONS = {
  matchTimer: true,
  timerStartSeconds: MATCH_TIMER_START_SECONDS,
  timerRefillSeconds: 60,
};

const NAV_SCREENS: Screen[] = [
  "friends",
  "home",
  "booster",
  "lobby",
  "story",
  "learn",
  "rules",
  "watch",
  "deck",
  "community",
  "tournaments",
  "ranked",
  "roadmap",
  "collection",
  "settings",
  "releases",
  "replays",
  "feedback",
  "myFeedback",
  "bugForum",
  "ideaForum",
  "notifications",
  "privacy",
  "customLab",
  "customDeck",
  "customPlay",
];

const NOTIFICATION_TAB_BY_SCREEN = {
  notifications: NotificationsTab.ALL.value,
  myFeedback: NotificationsTab.FEEDBACK.value,
} as const satisfies Partial<Record<Screen, NotificationsTab>>;

const SCREEN_BY_NOTIFICATION_TAB: Record<NotificationsTab, Screen> = {
  [NotificationsTab.ALL.value]: "notifications",
  [NotificationsTab.FEEDBACK.value]: "myFeedback",
};

export function withAccountAvatar(player: PlayerIdentity, account: RemoteAccount | null): PlayerIdentity {
  return {
    ...player,
    avatarId: account?.avatarId ?? null,
    avatarUrl: account?.avatarUrl ?? null,
  };
}

export function initialAppRoute({
  pathname,
  invitedRoomCode,
  hasReconnectSession,
  spectatorCode,
}: {
  pathname: string;
  invitedRoomCode: string | undefined;
  hasReconnectSession: boolean;
  spectatorCode?: string;
}): AppRoute {
  if (invitedRoomCode) return { screen: "lobby" };
  if (spectatorCode) return { screen: "watch" };
  const directRoute = routeFromPathname(pathname);
  if (directRoute?.screen === "game" && !hasReconnectSession) return { screen: "lobby" };
  return directRoute ?? { screen: "home" };
}

export function App() {
  useEffect(installAudioLifecycle, []);
  const pathname = window.location.pathname;
  const labCardId = cardEffectsLabCardId(pathname);
  return (
    <I18nProvider>
      <Suspense fallback={<ScreenFallback />}>
        {import.meta.env.DEV && /^\/dev\/effect-prompts\/?$/i.test(pathname) ? (
          <Stage>
            <EffectPromptGallery />
          </Stage>
        ) : import.meta.env.DEV && /^\/dev\/motion-reference\/?$/i.test(pathname) ? (
          <MotionReference />
        ) : /^\/dev\/badges\/?$/i.test(pathname) ? (
          <BadgeLayoutLab />
        ) : labCardId ? (
          <CardEffectsDemo cardId={labCardId} />
        ) : /^\/dev\/arena\/?$/i.test(pathname) ? (
          <Stage>
            <ArenaDemo />
          </Stage>
        ) : isEffectsLabPath(pathname) ? (
          <Stage>
            <LocalScenarioHelp />
          </Stage>
        ) : isBoardShowcasePath(pathname) ? (
          <BoardShowcase />
        ) : /^\/dev\/battle\/?$/i.test(pathname) ? (
          <LocalScenarioHelp />
        ) : isMobileComponentsLabPath(pathname) ? (
          <MobileComponentsLab />
        ) : isUiPreviewPath(pathname) ? (
          <UiPreview />
        ) : (
          <AppShell />
        )}
      </Suspense>
    </I18nProvider>
  );
}

function AppShell() {
  const famousDecks = useFamousDecks();
  if (!famousDecks) {
    return <ScreenFallback />;
  }
  return <LoadedAppShell famousDecks={famousDecks.decks} />;
}

function LoadedAppShell({ famousDecks }: { famousDecks: readonly DeckListing[] }) {
  const [player, setPlayer] = useState<PlayerIdentity>(loadIdentity);
  const [decks, setDecks] = useState<DeckListing[]>(loadDecks);
  const [activeDeckId, setActiveDeckId] = useState<string>(() =>
    loadActiveDeckId(selectableDecks({ personalDecks: loadDecks(), famousDecks })),
  );
  const dark = useDarkMode();
  const setDark = setDarkMode;
  const [account, setAccount] = useState<RemoteAccount | null>();
  const [decksReady, setDecksReady] = useState(false);
  const pendingDeckMutations = useRef(new Map<string, Promise<void>>());
  const editedDeckIds = useRef(new Set<string>());

  useEffect(() => {
    saveIdentity(player);
  }, [player]);

  useEffect(() => {
    saveDecks(decks);
  }, [decks]);

  useEffect(() => setRoomTicketAccount(!!account), [account]);

  useEffect(() => {
    void (async () => {
      const remoteAccount = await accountApi.me();
      setAccount(remoteAccount);
      setPlayer((current) => withAccountAvatar(current, remoteAccount));
      if (!remoteAccount) {
        setDecksReady(true);
        return;
      }
      const fetched = await accountApi.decks();
      const deleted = getDeletedDecks({ accountId: remoteAccount.id });
      const fetchedIds = new Set(fetched.map((deck) => deck.id));
      for (const [id, deletion] of deleted) {
        if (!deletion.acknowledged && !fetchedIds.has(id) && !editedDeckIds.current.has(id)) {
          setDeckDeleted({ accountId: remoteAccount.id, deckId: id, deleted: true, acknowledged: true });
        }
      }
      for (const deck of fetched) {
        const deletion = deleted.get(deck.id);
        if (deletion === undefined || editedDeckIds.current.has(deck.id)) {
          continue;
        }
        if (deletion.acknowledged) {
          setDeckDeleted({ accountId: remoteAccount.id, deckId: deck.id, deleted: false });
          continue;
        }
        await enqueueDeckMutation({
          pending: pendingDeckMutations.current,
          deckId: deck.id,
          perform: async () => {
            if (getDeletedDecks({ accountId: remoteAccount.id }).has(deck.id)) {
              await accountApi.deleteDeck(deck.id);
              setDeckDeleted({ accountId: remoteAccount.id, deckId: deck.id, deleted: true, acknowledged: true });
              setDeckSynced({ accountId: remoteAccount.id, deckId: deck.id, synced: false });
            }
          },
        }).catch(() => undefined);
      }
      const deletedIds = getDeletedDecks({ accountId: remoteAccount.id });
      const remote = fetched.filter((deck) => !deletedIds.has(deck.id));
      const remoteIds = new Set(remote.map((deck) => deck.id));
      const localDecks = loadDecks().filter((deck) => !deletedIds.has(deck.id));
      const syncedIds = getSyncedDeckIds({ accountId: remoteAccount.id });
      const removedElsewhereIds = new Set(
        localDecks
          .filter((deck) => !remoteIds.has(deck.id) && syncedIds.has(deck.id) && !editedDeckIds.current.has(deck.id))
          .map((deck) => deck.id),
      );
      setSyncedDeckIds({
        accountId: remoteAccount.id,
        deckIds: [...syncedIds, ...remoteIds].filter((id) => !removedElsewhereIds.has(id) && !deletedIds.has(id)),
      });
      const localOnly = localDecks
        .filter((deck) => !remoteIds.has(deck.id) && !removedElsewhereIds.has(deck.id))
        .slice(0, Math.max(0, 100 - remote.length));
      const localCovers = new Map(localDecks.map((deck) => [deck.id, deck.coverCardId]));
      const backfilled = remote
        .filter((deck) => !deck.coverCardId && localCovers.get(deck.id))
        .map((deck) => ({ ...deck, coverCardId: localCovers.get(deck.id) }));
      for (const deck of [...localOnly, ...backfilled]) {
        await enqueueDeckMutation({
          pending: pendingDeckMutations.current,
          deckId: deck.id,
          perform: async () => {
            if (!editedDeckIds.current.has(deck.id) && !getDeletedDecks({ accountId: remoteAccount.id }).has(deck.id)) {
              await accountApi.saveDeck(deck);
              setDeckSynced({ accountId: remoteAccount.id, deckId: deck.id, synced: true });
            }
          },
        });
      }
      setDecks((local) => {
        const currentDeletedIds = getDeletedDecks({ accountId: remoteAccount.id });
        return [...remote, ...backfilled]
          .filter((deck) => !editedDeckIds.current.has(deck.id))
          .reduce((all, deck) => upsertDeck(all, deck), local)
          .filter(
            (deck) =>
              !currentDeletedIds.has(deck.id) &&
              (!removedElsewhereIds.has(deck.id) || editedDeckIds.current.has(deck.id)),
          );
      });
      setDecksReady(true);
    })().catch(() => setAccount(null));
  }, []);

  useEffect(() => {
    saveActiveDeckId(activeDeckId);
  }, [activeDeckId]);

  useEffect(applyDarkMode, []);
  useEffect(applyTextScale, []);

  const manualDark = systemTheme.useManualDark();
  const preferencesReady = usePreferencesSync({
    accountId: account?.id,
    dark: manualDark,
    setDark: systemTheme.restoreManualDark,
  });

  const saveDeck = (deck: DeckListing, setActive: boolean) => {
    const filtered = { ...filterDeckToKnownCards(deck), updatedAt: Date.now() };
    editedDeckIds.current.add(deck.id);
    if (account) {
      setDeckDeleted({ accountId: account.id, deckId: deck.id, deleted: false });
    }
    setDecks((ds) => upsertDeck(ds, filtered));
    void enqueueDeckMutation({
      pending: pendingDeckMutations.current,
      deckId: deck.id,
      perform: async () => {
        const remoteAccount = account ?? (await accountApi.me());
        if (remoteAccount && !getDeletedDecks({ accountId: remoteAccount.id }).has(deck.id)) {
          await accountApi.saveDeck(filtered);
          setDeckSynced({ accountId: remoteAccount.id, deckId: deck.id, synced: true });
        }
      },
    }).catch(() => undefined);
    if (setActive) setActiveDeckId(deck.id);
  };

  async function saveDeckLanguage(deck: DeckListing) {
    const updated = { ...deck, updatedAt: Date.now() };
    editedDeckIds.current.add(deck.id);
    if (account) {
      await enqueueDeckMutation({
        pending: pendingDeckMutations.current,
        deckId: deck.id,
        perform: async () => {
          if (!getDeletedDecks({ accountId: account.id }).has(deck.id)) {
            await accountApi.saveDeck(updated);
            setDeckSynced({ accountId: account.id, deckId: deck.id, synced: true });
          }
        },
      });
    }
    if (!account || !getDeletedDecks({ accountId: account.id }).has(deck.id)) {
      setDecks((current) => upsertDeck(current, updated));
    }
  }

  const deleteDeck = (id: string) => {
    editedDeckIds.current.add(id);
    if (account) {
      setDeckDeleted({ accountId: account.id, deckId: id, deleted: true });
      setDeckSynced({ accountId: account.id, deckId: id, synced: false });
    }
    const remaining = removeDeck(decks, id);
    setDeckFavorite({ deckId: id, favorite: false });
    setDecks(remaining);
    if (activeDeckId === id) setActiveDeckId(selectableDecks({ personalDecks: remaining, famousDecks })[0]?.id ?? "");
    void enqueueDeckMutation({
      pending: pendingDeckMutations.current,
      deckId: id,
      perform: async () => {
        const remoteAccount = account ?? (await accountApi.me());
        if (remoteAccount) {
          if (!account) {
            setDeckDeleted({ accountId: remoteAccount.id, deckId: id, deleted: true });
            setDeckSynced({ accountId: remoteAccount.id, deckId: id, synced: false });
          }
          await accountApi.deleteDeck(id);
          setDeckDeleted({ accountId: remoteAccount.id, deckId: id, deleted: true, acknowledged: true });
          setDeckSynced({ accountId: remoteAccount.id, deckId: id, synced: false });
        }
      },
    }).catch(() => undefined);
  };

  const shared = {
    preferencesReady: account !== undefined && preferencesReady,
    player,
    setPlayer,
    account,
    setAccount,
    decks,
    activeDeckId,
    setActiveDeckId,
    saveDeck,
    deleteDeck,
    decksReady,
    saveDeckLanguage,
    dark,
    setDark,
  };

  return <AegisClient {...shared} />;
}

interface ClientProps {
  decksReady?: boolean;
  saveDeckLanguage?: (deck: DeckListing) => Promise<void>;
  preferencesReady?: boolean;
  player: PlayerIdentity;
  setPlayer: (update: (p: PlayerIdentity) => PlayerIdentity) => void;
  account?: RemoteAccount | null;
  setAccount?: (account: RemoteAccount | null) => void;
  decks: DeckListing[];
  activeDeckId: string;
  setActiveDeckId: (id: string) => void;
  saveDeck: (deck: DeckListing, setActive: boolean) => void;
  deleteDeck: (id: string) => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  initialScreen?: Screen;
}

export function AegisClient(props: ClientProps) {
  const famousDecks = useFamousDecks();
  if (!famousDecks) {
    return <ScreenFallback />;
  }
  return <LoadedAegisClient {...props} famousDecks={famousDecks.decks} />;
}

function LoadedAegisClient({
  famousDecks,
  preferencesReady = true,
  player,
  setPlayer,
  account = null,
  setAccount,
  decks,
  activeDeckId,
  setActiveDeckId,
  saveDeck,
  deleteDeck,
  decksReady = false,
  saveDeckLanguage,
  dark,
  setDark,
  initialScreen,
}: ClientProps & { famousDecks: readonly DeckListing[] }) {
  const quickChat = useQuickChatState({ accountId: account?.id });
  const canJudge = hasAccountCapability({ roles: account?.roles ?? [], capability: "canJudge" });
  const { t } = useTranslation();
  const effectivePlayer = useMemo<PlayerIdentity>(
    () =>
      account
        ? {
            ...player,
            name: account.displayName,
            avatarId: account.avatarId,
            avatarUrl: account.avatarUrl,
          }
        : {
            ...player,
            avatarId: player.guestAvatarId ?? null,
            avatarUrl: null,
          },
    [account, player],
  );
  const [invitedRoomCode, setInvitedRoomCode] = useState(() =>
    initialScreen ? undefined : roomCodeFromSearch(window.location.search),
  );
  const [sharedSpectatorCode] = useState(() =>
    initialScreen ? undefined : spectatorCodeFromSearch(window.location.search),
  );
  const [route, setRoute] = useState<AppRoute>(() => {
    if (initialScreen) return { screen: initialScreen };
    if (window.location.pathname === "/play/game" && sessionStorage.getItem("aegis:private-sealed-playing")) {
      return { screen: "lobby" };
    }
    return initialAppRoute({
      pathname: window.location.pathname,
      invitedRoomCode,
      spectatorCode: sharedSpectatorCode,
      hasReconnectSession: loadReconnectSession() !== undefined,
    });
  });
  const [timerOptions, setTimerOptions] = useState(DEFAULT_TIMER_OPTIONS);
  const [gameMode, setGameMode] = useState<GameMode>(GameMode.AUTOMATIC.value);
  const [allowRollback, setAllowRollback] = useState(false);
  const [requireGuestApproval, setRequireGuestApproval] = useState(false);
  const [spectatorsSeeHands, setSpectatorsSeeHands] = useState(false);
  const [spectatorsCanChat, setSpectatorsCanChat] = useState(false);
  const [turnOrder, setTurnOrder] = useState<PrivateTurnOrder>(PrivateTurnOrder.RANDOM.value);
  const [bestOf, setBestOf] = useState(loadMatchFormatPreference);
  const [rankedBestOf, setRankedBestOf] = useState<MatchBestOf>(1);
  /** Set between the games of a best-of-three: the next GameScreen takes this seat. */
  const [seriesGame, setSeriesGame] = useState<SeriesGameTicket>();
  const [awaitNextSeriesGame, setAwaitNextSeriesGame] = useState(false);
  const [tournamentGame, setTournamentGame] = useState<TournamentGameTicket>();
  const [customMatch, setCustomMatch] = useState<CustomMatchRequest>();
  const [privateSealedGame, setPrivateSealedGame] = useState<PrivateSealedGameTicket>();
  const [spectatedTournamentMatch, setSpectatedTournamentMatch] = useState<TournamentSpectateTarget>();
  const [storyBattleId, setStoryBattleId] = useState<string>();
  const [storyOwnDeck, setStoryOwnDeck] = useState(false);
  const [replayPractice, setReplayPractice] = useState<{
    position: ReplayPosition;
    opponent: ReplayPracticeOpponent;
  }>();
  const [startMode, setStartMode] = useState<StartMode>("casual");
  const [editingDeck, setEditingDeck] = useState<DeckListing | null>(null);
  // A community deck picked to play with. It lives for this session only and is never saved.
  const [borrowedDeck, setBorrowedDeck] = useState<DeckListing>();
  const [roomCode, setRoomCode] = useState<string>();
  const [spectatorFriendId, setSpectatorFriendId] = useState<string>();
  const [challengeTarget, setChallengeTarget] = useState<Friend>();
  const [queueChallenge, setQueueChallenge] = useState<MatchQueueSelection>();
  const [privateRoom, setPrivateRoom] = useState<PrivateRoom>();
  const [botDeckId, setBotDeckId] = useState<string>();
  const [rematchBotDeckId, setRematchBotDeckId] = useState<string>();
  const [botSettings, setBotSettings] = useState<BotSettings>();
  const [unlimited, setUnlimited] = useState(false);
  const [deckFormat, setDeckFormat] = useState<import("@aegis/shared").DeckFormat>("standard");
  const [betaBattleMode, setBetaBattleMode] = useState(false);
  const [matchDeckId, setMatchDeckId] = useState<string>();
  const [matchNumber, setMatchNumber] = useState(0);
  const [playerMenuAnchor, setPlayerMenuAnchor] = useState<HTMLElement | null>(null);
  const playerMenuOpen = playerMenuAnchor !== null;
  const [replayViewing, setReplayViewing] = useState(false);
  const [replayCloseRoute, setReplayCloseRoute] = useState<AppRoute>(PROFILE_ROUTE);
  const [themeOpen, setThemeOpen] = useState(false);
  const [bugReportOpen, setBugReportOpen] = useState(false);
  const [leaveMatchPromptOpen, setLeaveMatchPromptOpen] = useState(false);
  const concedeMatchRef = useRef<(() => void) | undefined>(undefined);
  const leaveMatchRouteRef = useRef<AppRoute | undefined>(undefined);
  const leaveMatchActionRef = useRef<(() => void) | undefined>(undefined);
  const setLeaveForfeitsMatch = useCallback((concede: (() => void) | undefined) => {
    concedeMatchRef.current = concede;
    if (!concede) {
      leaveMatchActionRef.current = undefined;
      setLeaveMatchPromptOpen(false);
    }
  }, []);
  const screen = route.screen;
  const rankedConfig = useRankedConfig();
  useEffect(() => {
    if (screen !== "deck") setEditingDeck(null);
  }, [screen]);

  useEffect(() => {
    if (screen !== "ranked" || rankedConfig?.enabled !== false) return;
    if (!initialScreen) window.history.replaceState(null, "", pathForRoute({ screen: "lobby" }));
    setRoute({ screen: "lobby" });
  }, [screen, rankedConfig, initialScreen]);

  const customCardsConfiguration = useCustomCardsConfiguration();
  const customPlayTarget: CustomPlayTarget | undefined =
    screen === "customPlay" ? (route.customCards?.kind === "play" ? route.customCards : { kind: "play" }) : undefined;
  const lockedFallback = customCardsConfiguration?.canUse ? undefined : getLockedCustomCardsFallback(route);
  useEffect(() => {
    if (!customCardsConfiguration || !lockedFallback) {
      return;
    }
    if (!initialScreen) {
      window.history.replaceState(null, "", pathForRoute(lockedFallback));
    }
    setRoute(lockedFallback);
  }, [customCardsConfiguration, lockedFallback, initialScreen]);

  useEffect(() => {
    if (initialScreen) return;
    const expectedPath = pathForRoute(route);
    if (window.location.pathname !== expectedPath) window.history.replaceState(null, "", expectedPath);
  }, []);

  const pagePath = pathForRoute(route);
  useEffect(() => {
    if (!initialScreen) {
      setPageMetadata({ path: pagePath });
    }
  }, [initialScreen, pagePath]);

  useEffect(() => {
    if (sharedSpectatorCode) startMatch("spectator", sharedSpectatorCode);
  }, []);

  /* Coming back from the Discord round trip lands on /login with a session; there
     is nothing left to sign in to, so the screen hands over to home. */
  useEffect(() => {
    if (initialScreen || !account || screen !== "login") return;
    if (window.location.pathname !== pathForRoute({ screen: "home" })) {
      window.history.replaceState(null, "", pathForRoute({ screen: "home" }));
    }
    setRoute({ screen: "home" });
  }, [account, screen, initialScreen]);

  useEffect(() => {
    if (initialScreen) return;
    const onPopState = () => {
      const nextRoute = routeFromPathname(window.location.pathname);
      const resolvedRoute: AppRoute =
        nextRoute?.screen === "game" && !loadReconnectSession()
          ? { screen: "lobby" }
          : (nextRoute ?? { screen: "home" });
      if (concedeMatchRef.current && resolvedRoute.screen !== "game") {
        leaveMatchActionRef.current = undefined;
        leaveMatchRouteRef.current = resolvedRoute;
        window.history.pushState(null, "", pathForRoute({ screen: "game" }));
        setLeaveMatchPromptOpen(true);
        return;
      }
      const resolvedPath = pathForRoute(resolvedRoute);
      if (window.location.pathname !== resolvedPath) window.history.replaceState(null, "", resolvedPath);
      setRoute(resolvedRoute);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [initialScreen]);

  const confirmLeaveMatch = () => {
    setLeaveMatchPromptOpen(false);
    const action = leaveMatchActionRef.current;
    leaveMatchActionRef.current = undefined;
    concedeMatchRef.current?.();
    const nextRoute = leaveMatchRouteRef.current ?? { screen: "lobby" };
    leaveMatchRouteRef.current = undefined;
    setSeriesGame(undefined);
    setTournamentGame(undefined);
    setPrivateSealedGame(undefined);
    sessionStorage.removeItem("aegis:private-sealed-playing");
    clearReconnectSession();
    if (action) {
      action();
      return;
    }
    window.history.replaceState(null, "", pathForRoute(nextRoute));
    setRoute(nextRoute);
  };

  const navigate = (nextRoute: AppRoute) => {
    setPlayerMenuAnchor(null);
    leaveGuard.run(() => {
      if (!initialScreen) {
        const path = pathForRoute(nextRoute);
        if (window.location.pathname !== path) window.history.pushState(null, "", path);
      }
      setRoute(nextRoute);
    });
  };
  const navigateScreen = (nextScreen: Screen) => navigate({ screen: nextScreen });
  const openPublicReplay = (replayId: string) => {
    setReplayCloseRoute(route);
    navigate({ screen: "replays", replayId });
  };

  const startMatch = (
    mode: StartMode,
    code?: string,
    requestedBotDeckId?: string,
    requestedBetaBattleMode?: boolean,
    requestedDeckId?: string | DeckListing,
    requestedUnlimited?: boolean,
    requestedFormat?: import("@aegis/shared").DeckFormat,
    requestedBotSettings?: BotSettings,
    requestedGameMode?: GameMode,
  ) => {
    // A lobby start explicitly requests a new match, even if a page
    // reload left a resumable seat from the previous match in storage.
    clearReconnectSession();
    setSeriesGame(undefined);
    setPrivateSealedGame(undefined);
    sessionStorage.removeItem("aegis:private-sealed-playing");
    setAwaitNextSeriesGame(false);
    setTournamentGame(undefined);
    setSpectatedTournamentMatch(undefined);
    setCustomMatch(undefined);
    if (mode !== "private_host" && mode !== "private_guest") setPrivateRoom(undefined);
    setStoryBattleId(undefined);
    setStoryOwnDeck(false);
    setReplayPractice(undefined);
    setStartMode(mode);
    setSpectatorFriendId(undefined);
    if (requestedGameMode) {
      setGameMode(requestedGameMode);
    }
    setRoomCode(code);
    setBotDeckId(requestedBotDeckId);
    setRematchBotDeckId(undefined);
    setBotSettings(requestedBotSettings);
    setBetaBattleMode(requestedBetaBattleMode === true);
    setUnlimited(requestedUnlimited === true);
    setDeckFormat(requestedFormat ?? (mode === "unlimited" || requestedUnlimited ? "unlimited" : "standard"));
    if (typeof requestedDeckId === "object") {
      setBorrowedDeck(structuredClone(requestedDeckId));
      setMatchDeckId(requestedDeckId.id);
    } else setMatchDeckId(requestedDeckId);
    navigateScreen("game");
  };

  const resumeMatchFromAnotherDevice = () => {
    setSeriesGame(undefined);
    setTournamentGame(undefined);
    setCustomMatch(undefined);
    setSpectatedTournamentMatch(undefined);
    setStoryBattleId(undefined);
    setSpectatorFriendId(undefined);
    setRoomCode(undefined);
    setStartMode("casual");
    setMatchNumber((current) => current + 1);
    navigateScreen("game");
  };

  const startCustomMatch = (request: CustomMatchRequest) => {
    startMatch(getCustomMatchStartMode(request), request.room?.code);
    setBotSettings(
      request.botDifficulty && { botDifficulty: request.botDifficulty, botStyle: BotStyle.BALANCED.value },
    );
    setChallengeTarget(undefined);
    setCustomMatch(request);
    setMatchNumber((current) => current + 1);
  };

  const playFromReplay = (position: ReplayPosition, opponent: ReplayPracticeOpponent) => {
    startMatch(opponent === ReplayPracticeOpponent.FRIEND.value ? "private_host" : "bot");
    setReplayPractice({ position, opponent });
    setMatchNumber((current) => current + 1);
  };

  const startLesson = (lessonId: string) => {
    startMatch("bot");
    setStoryBattleId(lessonId);
    setMatchNumber((current) => current + 1);
  };

  const availableDecks = useMemo(() => {
    const selectable = selectableDecks({ personalDecks: decks, famousDecks });
    return borrowedDeck ? [borrowedDeck, ...selectable] : selectable;
  }, [borrowedDeck, decks, famousDecks]);
  const ownDeckIds = useMemo(() => new Set(decks.map((deck) => deck.id)), [decks]);
  const matchDeck = deckById(availableDecks, matchDeckId ?? activeDeckId);
  const matchSleeveId = screen === "game" ? matchDeck?.sleeveId : undefined;
  useEffect(() => setDeckSleeveId(matchSleeveId), [matchSleeveId]);
  const matchEggSleeveId = screen === "game" ? matchDeck?.eggSleeveId : undefined;
  useEffect(() => setDeckEggSleeveId(matchEggSleeveId), [matchEggSleeveId]);
  const identityColor: ColorName = colorKey(player.color);

  const customBotDeck =
    startMode === "bot" && botDeckId?.startsWith("mine:")
      ? decks.find((deck) => deck.id === botDeckId.slice(5))
      : undefined;
  const drawsRandomBotDeck =
    startMode === "bot" &&
    !storyBattleId &&
    !replayPractice &&
    !customMatch &&
    (botDeckId === undefined || botDeckId.startsWith(RANDOM_SET_BOT_DECK_PREFIX));
  const customGameMode =
    customMatch?.mode === CustomPlayMode.PRIVATE_MANUAL.value ? GameMode.MANUAL.value : GameMode.AUTOMATIC.value;
  const standardGameMode =
    startMode === "bot" || startMode === "ranked" || tournamentGame || privateSealedGame || replayPractice
      ? GameMode.AUTOMATIC.value
      : gameMode;
  const effectiveGameMode = customMatch ? customGameMode : standardGameMode;
  const joinBestOf = startMode === "ranked" ? rankedBestOf : bestOf;
  const hostsOfficialRoom = startMode === "private_host" && !customMatch;
  const joinOptions = useMemo<AegisJoinOptions>(
    () => ({
      ...(customMatch ? DEFAULT_TIMER_OPTIONS : timerOptions),
      privateSealedGame,
      tournamentGameId: tournamentGame?.gameId,
      tournamentGameToken: tournamentGame?.token,
      ...(effectiveGameMode === GameMode.MANUAL.value ? { matchTimer: false } : {}),
      storyBattleId,
      storyGuestToken: storyBattleId ? getStoryGuestToken() : undefined,
      ...(storyBattleId && storyOwnDeck ? { storyOwnDeck: true } : {}),
      ...(replayPractice && (startMode === "bot" || startMode === "private_host")
        ? { replayPractice: replayPractice.position }
        : {}),
      ...(startMode === "bot" && replayPractice?.opponent === ReplayPracticeOpponent.BOTH_SEATS.value
        ? { controlsBothSeats: true }
        : {}),
      gameMode: effectiveGameMode,
      allowRollback: !customMatch && effectiveGameMode !== GameMode.MANUAL.value && allowRollback,
      ...(hostsOfficialRoom && requireGuestApproval ? { requireApproval: true } : {}),
      ...(hostsOfficialRoom && spectatorsSeeHands ? { spectatorsSeeHands: true } : {}),
      ...(hostsOfficialRoom && spectatorsCanChat ? { spectatorsCanChat: true } : {}),
      ...(hostsOfficialRoom && effectiveGameMode !== GameMode.MANUAL.value ? { turnOrder } : {}),
      bestOf: effectiveGameMode === GameMode.MANUAL.value ? 1 : joinBestOf,
      format: deckFormat,
      displayName: effectivePlayer.name,
      avatarId: effectivePlayer.avatarId ?? undefined,
      deckId: matchDeck?.id,
      deckName: matchDeck?.name,
      community: matchDeck?.community,
      ...(startMode === "bot" && botSettings?.handicap ? { botHandicap: botSettings.handicap } : {}),
      ...(startMode === "bot" &&
      !storyBattleId &&
      !replayPractice &&
      botSettings?.openingHand &&
      isOpeningHandInDeck({ hand: botSettings.openingHand, mainDeck: matchDeck?.mainDeck ?? [] })
        ? { openingHand: botSettings.openingHand }
        : {}),
      botDeck: customBotDeck
        ? {
            mainDeck: customBotDeck.mainDeck,
            eggDeck: customBotDeck.eggDeck,
            mainDeckArts: customBotDeck.mainDeckArts,
            eggDeckArts: customBotDeck.eggDeckArts,
          }
        : undefined,
      deck: {
        mainDeck: privateSealedGame ? [] : (matchDeck?.mainDeck ?? []),
        eggDeck: privateSealedGame ? [] : (matchDeck?.eggDeck ?? []),
        mainDeckArts: privateSealedGame ? undefined : matchDeck?.mainDeckArts,
        eggDeckArts: privateSealedGame ? undefined : matchDeck?.eggDeckArts,
      },
      ...(customMatch && {
        customBuild: formatCustomBuildReference(customMatch.customBuild),
        customQueue: getCustomQueueOption(customMatch),
        bestOf: 1,
        deckId: undefined,
        deckName: customMatch.deck.name,
        community: undefined,
        deck: { mainDeck: customMatch.deck.mainDeck, eggDeck: customMatch.deck.eggDeck },
        botDeck: customMatch.botDeck && {
          mainDeck: customMatch.botDeck.mainDeck,
          eggDeck: customMatch.botDeck.eggDeck,
        },
      }),
    }),
    [
      customMatch,
      tournamentGame,
      privateSealedGame,
      storyBattleId,
      storyOwnDeck,
      replayPractice,
      startMode,
      hostsOfficialRoom,
      effectivePlayer.name,
      effectivePlayer.avatarId,
      matchDeck,
      timerOptions,
      joinBestOf,
      customBotDeck,
      botSettings,
      deckFormat,
      allowRollback,
      requireGuestApproval,
      spectatorsSeeHands,
      spectatorsCanChat,
      turnOrder,
      effectiveGameMode,
    ],
  );

  const showNav = NAV_SCREENS.includes(screen) && !replayViewing;
  // Kept outside the nav so the count survives a match, where the nav is hidden.
  const inbox = useNotificationInbox(account?.id);
  const social = useSocialConnection({
    accountId: account?.id,
    onNotifications: () => {
      void inbox.load();
    },
    onAccept: (invite) => {
      setChallengeTarget(undefined);
      setInvitedRoomCode(undefined);
      startMatch("private_guest", invite.roomCode);
    },
  });
  function runSocialNavigation(action: () => void) {
    if (concedeMatchRef.current) {
      leaveMatchActionRef.current = action;
      leaveMatchRouteRef.current = undefined;
      setLeaveMatchPromptOpen(true);
      return;
    }
    action();
  }
  const challengeFriend = (friend: Friend) => {
    runSocialNavigation(() => {
      setInvitedRoomCode(undefined);
      setPrivateRoom(undefined);
      setChallengeTarget(friend);
      quickChat.minimize();
      navigateScreen("lobby");
    });
  };
  const inviteCreatedRoom = useCallback(
    (code: string) => {
      if (!challengeTarget) {
        return;
      }
      social.invite(challengeTarget.accountId, code);
      setChallengeTarget(undefined);
    },
    [challengeTarget, social.invite],
  );
  const openOwnFeedback = (feedbackId?: number) => navigate({ screen: "myFeedback", feedbackId });

  const refreshDiscordAvatar = async () => {
    const updated = await accountApi.refreshDiscordAvatar();
    if (account) setAccount?.({ ...account, ...updated });
  };

  return (
    <SocialContext.Provider
      value={{
        ...social,
        quickChat,
        challenge: challengeFriend,
        watch: (friend) => {
          runSocialNavigation(() => {
            quickChat.minimize();
            startMatch("spectator", friend.roomCode);
            setSpectatorFriendId(friend.accountId);
          });
        },
      }}
    >
      <Stage>
        {screen === "game" ? null : <PixelBackdrop />}
        {showNav ? (
          <TopNav
            screen={screen}
            onNav={navigateScreen}
            player={effectivePlayer}
            signedIn={!!account}
            role={highestAccountRole(account?.roles ?? [])}
            onOpenPlayerMenu={(anchor) => setPlayerMenuAnchor(playerMenuOpen ? null : anchor)}
            playerMenuOpen={playerMenuOpen}
            dark={dark}
            onToggleDark={setDark}
            onOpenTheme={() => setThemeOpen(true)}
            onSendFeedback={() => setBugReportOpen(true)}
            music={
              <MusicMenu
                onOpenSoundSettings={() =>
                  navigate({ screen: "settings", settingsSectionId: SOUND_SETTINGS_SECTION_ID })
                }
              />
            }
            connection={
              account && social.latency ? (
                <ConnectionSignal connected={social.connected} latency={social.latency} />
              ) : undefined
            }
            friends={account ? <FriendsDrawerButton /> : undefined}
            notifications={
              account ? (
                <NotificationBell
                  inbox={inbox}
                  onOpenFeedback={openOwnFeedback}
                  onViewAll={() => navigateScreen("notifications")}
                />
              ) : undefined
            }
          />
        ) : null}

        <div
          id="aegis-main"
          className={`aegis-screen-region${showNav ? " aegis-screen-region--nav" : ""}${screen === "replays" ? " aegis-screen-region--replays" : ""}${screen === "settings" && route.profile ? " aegis-screen-region--profile" : ""}`}
          tabIndex={-1}
        >
          <ClientErrorBoundary key={screen}>
            <Suspense fallback={<ScreenFallback />}>
              {screen === "home" && (
                <Home
                  accountId={account?.id}
                  decks={decks}
                  activeDeck={matchDeck}
                  activeDeckId={activeDeckId}
                  rankedEnabled={rankedConfig?.enabled === true}
                  onFindMatch={(queue) =>
                    navigate({
                      screen: "lobby",
                      rankedQueue: queue === HomeMatchQueue.RANKED.value,
                      matchSettings: true,
                    })
                  }
                  onPractice={() => navigate({ screen: "lobby", lobbyMode: LobbyMode.PRACTICE.value })}
                  onPrivateMatch={() => navigate({ screen: "lobby", lobbyMode: LobbyMode.PRIVATE.value })}
                  onChangeDeck={() => navigateScreen("lobby")}
                  onWatchLive={(code) => startMatch("spectator", code)}
                  onOpenWatch={() => navigateScreen("watch")}
                  onOpenReplay={openPublicReplay}
                  onOpenPublicReplays={() => navigate({ screen: "replays", publicReplays: true })}
                  onOpenTournament={(id) => navigate({ screen: "tournaments", tournament: { kind: "detail", id } })}
                  onOpenTournaments={() => navigate({ screen: "tournaments", tournament: { kind: "catalog" } })}
                  onCreateTournament={() => navigate({ screen: "tournaments", tournament: { kind: "create" } })}
                  onOpenBooster={() => navigateScreen("booster")}
                  onOpenBugForum={() => navigateScreen("bugForum")}
                  onOpenBugReport={(forumReportId) => navigate({ screen: "bugForum", forumReportId })}
                  onEditDeck={(deck) => {
                    setEditingDeck(deck);
                    navigateScreen("deck");
                  }}
                  onPlayDeck={(deck) => {
                    setActiveDeckId(deck.id);
                    navigate({ screen: "lobby", matchSettings: true });
                  }}
                  onBuildDeck={() => navigateScreen("deck")}
                  onOpenDecks={() => navigateScreen("deck")}
                  onOpenRanked={() => navigateScreen("ranked")}
                  onSignIn={() => navigateScreen("login")}
                  onReportBug={() => setBugReportOpen(true)}
                  onOpenReleases={() => navigateScreen("releases")}
                  onResumeMatch={resumeMatchFromAnotherDevice}
                />
              )}

              {screen === "booster" && (
                <PackOpening
                  onBack={() => navigate({ screen: "collection", collectionTab: CollectionTab.BOOSTERS.value })}
                />
              )}

              {screen === "feedback" && (
                <FeedbackScreen
                  key={account?.id ?? "guest"}
                  isAdmin={account?.isAdmin === true}
                  selectedId={route.feedbackId}
                  onSelect={(feedbackId) => navigate({ screen: "feedback", feedbackId })}
                  onOpenDeck={(communityDeckId) => navigate({ screen: "community", communityDeckId })}
                />
              )}
              {(screen === "notifications" || screen === "myFeedback") && (
                <NotificationsScreen
                  inbox={inbox}
                  tab={NOTIFICATION_TAB_BY_SCREEN[screen]}
                  onTabChange={(tab) => navigateScreen(SCREEN_BY_NOTIFICATION_TAB[tab])}
                  onOpenFeedback={openOwnFeedback}
                  feedback={
                    <MyFeedbackPanel
                      key={account?.id ?? "guest"}
                      signedIn={!!account}
                      focusId={route.feedbackId}
                      onSignIn={() => navigateScreen("login")}
                      onSendFeedback={() => setBugReportOpen(true)}
                    />
                  }
                />
              )}
              {screen === "login" && <Login onBack={() => navigateScreen("home")} />}

              {screen === "learn" && (
                <LearnScreen
                  key={account?.id ?? "guest"}
                  signedIn={!!account}
                  onSignIn={() => navigateScreen("login")}
                  onStartLesson={startLesson}
                  onOpenRules={(chapterId) => {
                    navigateScreen("rules");
                    if (chapterId) {
                      window.history.replaceState(
                        null,
                        "",
                        `${SCREEN_PATHS.rules}#${getRulesChapterAnchor(chapterId)}`,
                      );
                    }
                  }}
                />
              )}
              {screen === "rules" && (
                <RulesScreen
                  key={account?.id ?? "guest"}
                  signedIn={!!account}
                  onBack={() => navigateScreen("learn")}
                  onStartLesson={startLesson}
                />
              )}
              {screen === "story" && (
                <StoryScreen
                  key={account?.id ?? "guest"}
                  initialBattleId={storyBattleId}
                  signedIn={!!account}
                  decks={decks.filter((deck) => deckLegality(deck).legal)}
                  onSignIn={() => navigateScreen("login")}
                  onStart={(battleId, deckId) => {
                    startMatch("bot", undefined, undefined, undefined, deckId);
                    setStoryBattleId(battleId);
                    setStoryOwnDeck(deckId !== undefined);
                  }}
                />
              )}
              {customPlayTarget && lockedFallback ? <ScreenFallback /> : null}
              {(screen === "lobby" || (customPlayTarget && !lockedFallback)) && (
                <Lobby
                  customPlay={
                    customCardsConfiguration?.canUse || customPlayTarget?.roomCode
                      ? {
                          target: customPlayTarget,
                          inviteOnly: !customCardsConfiguration?.canUse,
                          signedIn: Boolean(account),
                          onSignIn: () => navigateScreen("login"),
                          navigate,
                          onStartMatch: startCustomMatch,
                        }
                      : undefined
                  }
                  initialRanked={route.rankedQueue === true}
                  initialMode={route.lobbyMode}
                  player={effectivePlayer}
                  decks={decks}
                  borrowedDeck={borrowedDeck}
                  onUseProviderDeck={(deck) => {
                    setBorrowedDeck(deck);
                    setActiveDeckId(deck.id);
                  }}
                  onBorrowCommunityDeck={(id) => {
                    void communityApi
                      .deck(id)
                      .then((deck) => {
                        const listing = communityDeckListing(deck);
                        setBorrowedDeck(listing);
                        setActiveDeckId(listing.id);
                      })
                      .catch(() => undefined);
                  }}
                  onOpenCommunityDeck={(id) => navigate({ screen: "community", communityDeckId: id })}
                  accountId={account?.id}
                  activeDeckId={activeDeckId}
                  onSelectDeck={setActiveDeckId}
                  onCopyDeck={(preset) => {
                    const copy = copyDeckPreset(preset, decks, t("deck.copyName", { name: preset.name }));
                    saveDeck(copy, true);
                    navigateScreen("deck");
                  }}
                  onEditDeck={(deck) => {
                    setEditingDeck(deck);
                    navigateScreen("deck");
                  }}
                  onNav={navigateScreen}
                  timerOptions={timerOptions}
                  onTimerOptionsChange={setTimerOptions}
                  gameMode={gameMode}
                  onGameModeChange={setGameMode}
                  allowRollback={allowRollback}
                  onAllowRollbackChange={setAllowRollback}
                  requireGuestApproval={requireGuestApproval}
                  onRequireGuestApprovalChange={setRequireGuestApproval}
                  spectatorsSeeHands={spectatorsSeeHands}
                  onSpectatorsSeeHandsChange={setSpectatorsSeeHands}
                  spectatorsCanChat={spectatorsCanChat}
                  onSpectatorsCanChatChange={setSpectatorsCanChat}
                  matchmakingCooldownUntil={account?.matchmakingCooldownUntil ?? null}
                  turnOrder={turnOrder}
                  onTurnOrderChange={setTurnOrder}
                  bestOf={bestOf}
                  onBestOfChange={setBestOf}
                  rankedBestOf={rankedBestOf}
                  onRankedBestOfChange={setRankedBestOf}
                  invitedRoomCode={invitedRoomCode}
                  key={
                    customPlayTarget
                      ? JSON.stringify(customPlayTarget)
                      : (challengeTarget?.accountId ?? invitedRoomCode ?? "lobby")
                  }
                  challengeFriendName={challengeTarget?.displayName}
                  onCancelChallenge={() => setChallengeTarget(undefined)}
                  privateRoom={privateRoom}
                  onLeavePrivateRoom={() => setPrivateRoom(undefined)}
                  onOpenCustomRoom={(code) => {
                    setInvitedRoomCode(undefined);
                    navigate(customCardsRoutes.play({ roomCode: code }));
                  }}
                  onStartPrivateSealedGame={(ticket) => {
                    if (loadReconnectSession()?.roomId !== ticket.roomId) {
                      clearReconnectSession();
                    }
                    sessionStorage.setItem("aegis:private-sealed-playing", "true");
                    setPrivateSealedGame(ticket);
                    setCustomMatch(undefined);
                    setSpectatedTournamentMatch(undefined);
                    setSeriesGame(undefined);
                    setTournamentGame(undefined);
                    setStoryBattleId(undefined);
                    setStartMode("casual");
                    setRoomCode(undefined);
                    setBotDeckId(undefined);
                    setMatchNumber((current) => current + 1);
                    navigateScreen("game");
                  }}
                  onStart={startMatch}
                  openMatchSettings={route.matchSettings === true}
                  queueChallenge={queueChallenge}
                  onQueueChallengeHandled={() => setQueueChallenge(undefined)}
                />
              )}

              {screen === "watch" && (
                <WatchScreen
                  initialCode={sharedSpectatorCode}
                  rankedEnabled={rankedConfig?.enabled === true}
                  onWatch={(code) => startMatch("spectator", code)}
                  onNav={navigateScreen}
                  onOpenMatchSettings={() => navigate({ screen: "lobby", matchSettings: true })}
                  onCreateRoom={() => {
                    setInvitedRoomCode(undefined);
                    setPrivateRoom(undefined);
                    setChallengeTarget(undefined);
                    navigate({ screen: "lobby", lobbyMode: LobbyMode.PRIVATE.value });
                  }}
                  onJoinRoom={(code) => {
                    setPrivateRoom(undefined);
                    setChallengeTarget(undefined);
                    setInvitedRoomCode(code);
                    navigateScreen("lobby");
                  }}
                  onChallengeQueue={(selection) => {
                    setInvitedRoomCode(undefined);
                    setPrivateRoom(undefined);
                    setChallengeTarget(undefined);
                    setQueueChallenge(selection);
                    navigate({ screen: "lobby", lobbyMode: LobbyMode.CASUAL.value });
                  }}
                />
              )}

              {screen === "deck" && (
                <DeckBuilder
                  initialEditingDeck={editingDeck}
                  decks={decks}
                  activeDeckId={activeDeckId}
                  onSelectDeck={setActiveDeckId}
                  onSaveDeck={saveDeck}
                  onDeleteDeck={deleteDeck}
                  signedIn={!!account}
                  onNav={(next) => {
                    setEditingDeck(null);
                    navigateScreen(next);
                  }}
                />
              )}

              {screen === "community" && (
                <CommunityScreen
                  deckId={route.communityDeckId}
                  playerId={route.communityPlayerId}
                  section={route.communityMeta ? CommunitySection.META.value : CommunitySection.DECKS.value}
                  metaAvailable={rankedConfig?.enabled}
                  signedIn={!!account}
                  accountId={account?.id}
                  isAdmin={account?.isAdmin === true}
                  onOpenDeck={(id) => navigate({ screen: "community", communityDeckId: id })}
                  onOpenPlayer={(id) => navigate({ screen: "community", communityPlayerId: id })}
                  onBack={() => navigate({ screen: "community" })}
                  onSectionChange={(section) => navigate(getCommunitySectionRoute(section))}
                  onOpenRanked={() => navigateScreen("ranked")}
                  onPlay={(deck) => {
                    const listing = communityDeckListing(deck);
                    setBorrowedDeck(listing);
                    setActiveDeckId(listing.id);
                    navigateScreen("lobby");
                  }}
                  onCopy={(deck) => {
                    saveDeck(
                      {
                        ...copyDeckPreset(communityDeckListing(deck), decks, t("deck.copyName", { name: deck.name })),
                        blurb: t("community.byAuthor", { name: deck.author.displayName }),
                      },
                      false,
                    );
                    if (account) void communityApi.recordCopy(deck.id).catch(() => undefined);
                  }}
                />
              )}

              {screen === "ranked" && rankedConfig?.enabled && (
                <RankedScreen
                  player={effectivePlayer}
                  signedIn={Boolean(account)}
                  canJudge={canJudge}
                  onPlay={() => navigate({ screen: "lobby", rankedQueue: true, matchSettings: true })}
                  onNav={navigateScreen}
                />
              )}

              {screen === "tournaments" && (
                <TournamentsScreen
                  decks={decks}
                  onDecks={() => navigate({ screen: "deck" })}
                  view={route.tournament ?? { kind: "catalog" }}
                  onViewChange={(tournament) => navigate({ screen: "tournaments", tournament })}
                  onOpenReplay={(replayId) => {
                    setReplayCloseRoute(route);
                    navigate({ screen: "replays", replayId, tournamentReplay: true });
                  }}
                  onWatchMatch={(target) => {
                    startMatch("spectator");
                    setSpectatedTournamentMatch(target);
                    setMatchNumber((current) => current + 1);
                  }}
                  onJoinGame={(ticket) => {
                    setPrivateSealedGame(undefined);
                    sessionStorage.removeItem("aegis:private-sealed-playing");
                    clearReconnectSession();
                    setSeriesGame(undefined);
                    setSpectatedTournamentMatch(undefined);
                    setTournamentGame(ticket);
                    setCustomMatch(undefined);
                    setStoryBattleId(undefined);
                    setStartMode("casual");
                    setRoomCode(undefined);
                    setBotDeckId(undefined);
                    setBetaBattleMode(false);
                    setUnlimited(false);
                    setDeckFormat("standard");
                    setMatchNumber((current) => current + 1);
                    navigateScreen("game");
                  }}
                />
              )}

              {screen === "roadmap" && (
                <RoadmapScreen
                  itemId={route.roadmapItemId}
                  signedIn={!!account}
                  isAdmin={account?.isAdmin === true}
                  metaAvailable={rankedConfig?.enabled === true}
                  onSignIn={() => navigateScreen("login")}
                  onOpen={(id) => navigate({ screen: "roadmap", roadmapItemId: id })}
                  onSectionChange={(section) => navigate(getCommunitySectionRoute(section))}
                  onSuggest={() => setBugReportOpen(true)}
                />
              )}

              {(screen === "bugForum" || screen === "ideaForum") && (
                <ForumScreen
                  key={`${screen}-${account?.id ?? "guest"}`}
                  board={screen === "bugForum" ? ForumBoard.BUGS.value : ForumBoard.IDEAS.value}
                  reportId={route.forumReportId}
                  signedIn={!!account}
                  metaAvailable={rankedConfig?.enabled === true}
                  onSignIn={() => navigateScreen("login")}
                  onOpen={(forumReportId) => navigate({ screen, forumReportId })}
                  onSectionChange={(section) => navigate(getCommunitySectionRoute(section))}
                />
              )}

              {screen === "friends" && <FriendsScreen signedIn={!!account} onSignIn={() => navigateScreen("login")} />}

              {screen === "collection" && (
                <Collection
                  tab={route.collectionTab ?? CollectionTab.CARDS.value}
                  onTabChange={(collectionTab) => navigate({ screen: "collection", collectionTab })}
                  onOpenBooster={() => navigateScreen("booster")}
                />
              )}

              {(screen === "customLab" || screen === "customDeck") &&
                route.customCards?.kind !== "play" &&
                (lockedFallback ? (
                  <ScreenFallback />
                ) : (
                  <CustomCardsScreens
                    route={route.customCards ?? { kind: "browse" }}
                    signedIn={Boolean(account)}
                    onSignIn={() => navigateScreen("login")}
                    navigate={navigate}
                    rankedEnabled={rankedConfig?.enabled === true}
                  />
                ))}

              {screen === "replays" && route.replayId && (
                <ReplaysScreen
                  key={route.replayId}
                  replayId={route.replayId}
                  onCopyDeck={(deck) =>
                    saveDeck(copyDeckPreset(deck, decks, t("deck.copyName", { name: deck.name })), false)
                  }
                  onPlayFromHere={playFromReplay}
                  tournamentReplay={route.tournamentReplay}
                  onCloseLink={() => {
                    navigate(replayCloseRoute);
                    setReplayCloseRoute(PROFILE_ROUTE);
                  }}
                  onViewingChange={setReplayViewing}
                />
              )}

              {screen === "replays" && route.publicReplays && <PublicReplaysScreen onOpen={openPublicReplay} />}

              {screen === "releases" && <ReleasesScreen />}
              {screen === "privacy" && <PrivacyScreen />}

              {screen === "settings" && route.profile && (
                <ProfileScreen
                  onCopyDeck={(deck) =>
                    saveDeck(copyDeckPreset(deck, decks, t("deck.copyName", { name: deck.name })), false)
                  }
                  onPlayFromHere={playFromReplay}
                  account={account}
                  player={effectivePlayer}
                  onViewingChange={setReplayViewing}
                  onAccountChange={(updated) => setAccount?.({ ...account, ...updated })}
                  onGuestChange={(name, avatarId) =>
                    setPlayer((current) => ({
                      ...current,
                      name,
                      guestAvatarId: avatarId,
                      color: accentForAvatar(avatarId, colorKey(current.color)),
                    }))
                  }
                  onRefreshDiscordAvatar={account?.discordLinked ? refreshDiscordAvatar : undefined}
                  avatarMenuRequest={route.avatarMenuRequest}
                />
              )}
              {screen === "settings" && !route.profile && (
                <Settings
                  decks={decks}
                  decksReady={decksReady}
                  onSaveDeckLanguage={saveDeckLanguage}
                  player={effectivePlayer}
                  account={account}
                  dark={dark}
                  onToggleDark={setDark}
                  initialSectionId={route.settingsSectionId}
                />
              )}

              {screen === "game" && (
                <GameScreen
                  onCopyUsedDeck={(deck) =>
                    saveDeck(copyDeckPreset(deck, decks, t("deck.copyName", { name: deck.name })), false)
                  }
                  ownDeckIds={ownDeckIds}
                  onEditUsedDeck={(deckId) => {
                    const deck = decks.find((entry) => entry.id === deckId);
                    if (!deck) return;
                    setSeriesGame(undefined);
                    setTournamentGame(undefined);
                    setEditingDeck(deck);
                    navigateScreen("deck");
                  }}
                  renderSeriesDeckPicker={(params) => (
                    <SeriesDeckDialog
                      {...params}
                      decks={decks}
                      activeDeckId={matchDeck?.id ?? ""}
                      accountId={account?.id}
                      onCopyDeck={(deck) =>
                        saveDeck(copyDeckPreset(deck, decks, t("deck.copyName", { name: deck.name })), false)
                      }
                      onChoose={(deck) => {
                        params.onChoose(deck);
                        if (!availableDecks.some((entry) => entry.id === deck.id)) {
                          setBorrowedDeck(structuredClone(deck));
                        }
                        setMatchDeckId(deck.id);
                      }}
                    />
                  )}
                  autoHatchReady={preferencesReady}
                  key={matchNumber}
                  spectatorFriendId={spectatorFriendId}
                  onPrivateRoomReady={inviteCreatedRoom}
                  joinOptions={joinOptions}
                  identityColor={identityColor}
                  identityAvatarId={effectivePlayer.avatarId}
                  identityAvatarUrl={effectivePlayer.avatarUrl}
                  startMode={startMode}
                  roomCode={roomCode}
                  tournamentMatch={spectatedTournamentMatch}
                  waitForHost={
                    startMode === "private_guest" &&
                    (privateRoom?.code === roomCode || customMatch?.room?.waitForHost === true)
                  }
                  botDeckId={rematchBotDeckId ?? botDeckId}
                  offersSameBotDeckRematch={drawsRandomBotDeck}
                  botSettings={botSettings}
                  betaBattleMode={betaBattleMode}
                  unlimited={unlimited}
                  seriesGame={seriesGame}
                  onSeriesNext={(ticket) => {
                    clearReconnectSession();
                    setSeriesGame(ticket);
                    setMatchNumber((current) => current + 1);
                  }}
                  awaitNextSeriesGame={awaitNextSeriesGame}
                  onSpectateNextSeriesGame={() => {
                    clearReconnectSession();
                    setAwaitNextSeriesGame(true);
                    setMatchNumber((current) => current + 1);
                  }}
                  presentationPacing={SEQUENTIAL_PACING_ENABLED ? "sequential" : "current"}
                  signedIn={!!account}
                  onLeaveForfeitsChange={setLeaveForfeitsMatch}
                  onStartLesson={startLesson}
                  onResumeMatch={account ? resumeMatchFromAnotherDevice : undefined}
                  onExit={(next) => {
                    setSeriesGame(undefined);
                    if (spectatedTournamentMatch) {
                      setSpectatedTournamentMatch(undefined);
                      navigate({
                        screen: "tournaments",
                        tournament: { kind: "detail", id: spectatedTournamentMatch.tournamentId },
                      });
                      return;
                    }
                    if (privateSealedGame) {
                      setPrivateSealedGame(undefined);
                      sessionStorage.removeItem("aegis:private-sealed-playing");
                      clearReconnectSession();
                      navigateScreen("lobby");
                      return;
                    }
                    if (tournamentGame) {
                      setTournamentGame(undefined);
                      navigate({
                        screen: "tournaments",
                        tournament: { kind: "detail", id: tournamentGame.tournamentId },
                      });
                      return;
                    }
                    if (customMatch && next === "lobby") {
                      navigate(
                        customCardsRoutes.play({ setId: customMatch.customBuild.setId, mode: customMatch.mode }),
                      );
                      return;
                    }
                    void import("@/learn/getMatchExitScreen")
                      .then(({ getMatchExitScreen }) => navigateScreen(getMatchExitScreen({ storyBattleId, next })))
                      .catch(() => navigateScreen(next));
                  }}
                  onRematch={(
                    privateRoomCode,
                    roomUnlimited,
                    roomHost,
                    roomFormat,
                    roomGameMode,
                    roomStartMode,
                    sameBotDeckId,
                  ) => {
                    if (privateSealedGame) {
                      setPrivateSealedGame(undefined);
                      sessionStorage.removeItem("aegis:private-sealed-playing");
                      clearReconnectSession();
                      navigateScreen("lobby");
                      return;
                    }
                    if (tournamentGame) {
                      clearReconnectSession();
                      setTournamentGame(undefined);
                      navigate({
                        screen: "tournaments",
                        tournament: { kind: "detail", id: tournamentGame.tournamentId },
                      });
                      return;
                    }
                    clearReconnectSession();
                    setSeriesGame(undefined);
                    if (!customMatch) {
                      setGameMode(roomGameMode ?? GameMode.AUTOMATIC.value);
                    }
                    if (privateRoomCode && customMatch) {
                      navigate(
                        customCardsRoutes.play({
                          ...customMatch.customBuild,
                          mode: customMatch.mode,
                          roomCode: privateRoomCode,
                          hostsRoom: roomHost ?? startMode === "private_host",
                        }),
                      );
                      return;
                    }
                    if (privateRoomCode) {
                      setPrivateRoom({
                        code: privateRoomCode,
                        host: roomHost ?? startMode === "private_host",
                        unlimited: roomUnlimited,
                        format: roomFormat,
                        gameMode: roomGameMode,
                      });
                      navigateScreen("lobby");
                      return;
                    }
                    if (roomStartMode) {
                      setStartMode(roomStartMode);
                      setDeckFormat(roomFormat ?? deckFormat);
                      setUnlimited(roomUnlimited ?? unlimited);
                    }
                    setRematchBotDeckId(sameBotDeckId);
                    setMatchNumber((current) => current + 1);
                  }}
                />
              )}
            </Suspense>
          </ClientErrorBoundary>
        </div>

        {playerMenuOpen ? (
          <PlayerMenu
            player={effectivePlayer}
            signedIn={!!account}
            anchor={playerMenuAnchor}
            isAdmin={account?.isAdmin === true}
            onNav={navigateScreen}
            onProfile={() => navigate({ screen: "settings", profile: true })}
            onChangeAvatar={() => navigate({ screen: "settings", profile: true, avatarMenuRequest: Date.now() })}
            onSignOut={
              account
                ? () => {
                    void accountApi.logout().then(() => location.reload());
                  }
                : undefined
            }
            onReportBug={() => setBugReportOpen(true)}
            onClose={() => setPlayerMenuAnchor(null)}
          />
        ) : null}

        {themeOpen ? (
          <ClientErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <InterfaceThemeDialog dark={dark} onToggleDark={setDark} onClose={() => setThemeOpen(false)} />
            </Suspense>
          </ClientErrorBoundary>
        ) : null}
        {bugReportOpen ? (
          <ClientErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <BugReportDialog signedIn={!!account} onClose={() => setBugReportOpen(false)} />
            </Suspense>
          </ClientErrorBoundary>
        ) : null}
        {leaveMatchPromptOpen ? (
          <LeaveMatchDialog
            onConfirm={confirmLeaveMatch}
            onClose={() => {
              leaveMatchActionRef.current = undefined;
              setLeaveMatchPromptOpen(false);
            }}
          />
        ) : null}
        <FriendsDrawer />
        <SocialInvites canAccept={screen !== "game"} />
        <SocialNotice />
      </Stage>
    </SocialContext.Provider>
  );
}
