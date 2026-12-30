import { publicProfileCustomization } from "#api/db/migrations/077-public-profile-customization";
import { sealedTournaments } from "#api/db/migrations/076-sealed-tournaments";
import { privateSealedResults } from "#api/db/migrations/075-private-sealed-results";
import { privateSealed } from "#api/db/migrations/074-private-sealed";
import { voidOutageResults } from "#api/db/migrations/069-void-outage-results";
import { tournamentDiscordGuild } from "#api/db/migrations/048-tournament-discord-guild";
import { slimDeckMatchLedger } from "#api/db/migrations/049-slim-deck-match-ledger";
import { accountRoles } from "#api/db/migrations/050-account-roles";
import { tournamentDiscordChannels } from "#api/db/migrations/047-tournament-discord-channels";
import { removeTournamentPresets } from "#api/db/migrations/046-remove-tournament-presets";
import { communityTournaments } from "#api/db/migrations/044-community-tournaments";
import { tournamentSpectators } from "#api/db/migrations/045-tournament-spectators";
import { deckCompositionMatchups } from "#api/db/migrations/043-deck-composition-matchups";
import { deckHistory } from "#api/db/migrations/042-deck-history";
import { friendsSystem } from "#api/db/migrations/041-friends-system";
import { deckProviders } from "#api/db/migrations/037-deck-providers";
import { storyGuestProgress } from "#api/db/migrations/039-story-guest-progress";
import { communityDeckModeration } from "#api/db/migrations/040-community-deck-moderation";
import { accountAvatarImage } from "#api/db/migrations/051-account-avatar-image";
import { storyProgress } from "#api/db/migrations/038-story-progress";
import { deckMatchupResults } from "#api/db/migrations/057-deck-matchup-results";
import { optionalRankedRegion } from "#api/db/migrations/058-optional-ranked-region";
import { competitiveArchetypes } from "#api/db/migrations/059-competitive-archetypes";
import { tournamentBetaCards } from "#api/db/migrations/060-tournament-beta-cards";
import { replayFeaturedDeckIcons } from "#api/db/migrations/061-replay-featured-deck-icons";
import { feedbackForum } from "#api/db/migrations/062-feedback-forum";
import { replayFrameLimit } from "#api/db/migrations/063-replay-frame-limit";
import { feedbackReportReplayFiles } from "#api/db/migrations/064-feedback-report-replay-files";
import { tournamentGameReplays } from "#api/db/migrations/065-tournament-game-replays";
import { incidentEligibleDrops } from "#api/db/migrations/068-incident-eligible-drops";
import { deckSideDeck } from "#api/db/migrations/067-deck-side-deck";
import { feedbackWithdrawnStatus } from "#api/db/migrations/066-feedback-withdrawn-status";
import type { Migration } from "../migrator.js";
import { initialSchema } from "./001-initial-schema.js";
import { tournamentProgramColumns } from "./002-tournament-program-columns.js";
import { tournamentRulesAndBanlist } from "./003-tournament-rules-and-banlist.js";
import { tournamentParticipants } from "./004-tournament-participants.js";
import { matchSeriesAndGames } from "./005-match-series-and-games.js";
import { phasesAndRounds } from "./006-phases-and-rounds.js";
import { deadlineScheduler } from "./007-deadline-scheduler.js";
import { botParticipants } from "./008-bot-participants.js";
import { topCut } from "./009-top-cut.js";
import { tournamentEvents } from "./010-tournament-events.js";
import { gameDeckSnapshots } from "./011-game-deck-snapshots.js";
import { accountAvatar } from "./012-account-avatar.js";
import { accountAdmin } from "./013-account-admin.js";
import { accountDisplayNameChange } from "./014-account-display-name-change.js";

import { deckCardArts } from "./015-deck-card-arts.js";
import { deckCoverCard } from "./016-deck-cover-card.js";
import { accountPreferences } from "./017-account-preferences.js";
import { emailDailyUsage } from "./018-email-daily-usage.js";
import { communityDecks } from "./019-community-decks.js";
import { deckSleeve } from "./020-deck-sleeve.js";
import { deckEggSleeve } from "./021-deck-egg-sleeve.js";
import { publicDeckHiddenStatus } from "./022-public-deck-hidden-status.js";
import { accountAvatarCheckedAt } from "./023-account-avatar-checked-at.js";
import { feedbackReports } from "./024-feedback-reports.js";
import { savedDeckFormat } from "./025-deck-format.js";
import { feedbackTriage } from "./026-feedback-triage.js";
import { communityDeckReports } from "./027-community-deck-reports.js";
import { resetFeedbackBaseline } from "./028-reset-feedback-baseline.js";
import { accountReplays } from "./029-account-replays.js";
import { replaySharingHistory } from "./030-replay-sharing-history.js";
import { feedbackReportReplays } from "./031-feedback-report-replays.js";

import { magicLinkRequestLimits } from "#api/db/migrations/032-magic-link-request-limits";
import { connectionDrops } from "#api/db/migrations/033-connection-drops";
import { communityRoadmap } from "#api/db/migrations/034-community-roadmap";
import { playtestGroup } from "#api/db/migrations/035-playtest-group";

import { publicDeckGuide } from "#api/db/migrations/036-public-deck-guide";

import { tournamentRoundStartMode } from "#api/db/migrations/052-tournament-round-start-mode";
import { publicReplayListing } from "#api/db/migrations/053-public-replay-listing";
import { tournamentTiebreakValues } from "#api/db/migrations/054-tournament-tiebreak-values";
import { replayMarkers } from "#api/db/migrations/055-replay-markers";
import { replayNotes } from "#api/db/migrations/056-replay-notes";
import { feedbackReplayPlayback } from "#api/db/migrations/078-feedback-replay-playback";
import { rankedBestOf } from "#api/db/migrations/079-ranked-best-of";
import { rankedBestOfThreeRecord } from "#api/db/migrations/080-ranked-best-of-three-record";
import { replayNoteSegments } from "#api/db/migrations/081-replay-note-segments";
import { replayComments } from "#api/db/migrations/082-replay-comments";
import { rankedPairsHeartbeatIndex } from "#api/db/migrations/083-ranked-pairs-heartbeat-index";
import { rankedReportGame } from "#api/db/migrations/084-ranked-report-game";
import { accountReplaysMatchIndex } from "#api/db/migrations/085-account-replays-match-index";
import { accountSanctions } from "#api/db/migrations/086-account-sanctions";
import { customCards } from "#api/db/migrations/087-custom-cards";
import { retiredCustomCardNumbers } from "#api/db/migrations/088-retired-custom-card-numbers";
import { customImageReferencesIndex } from "#api/db/migrations/089-custom-image-references-index";
import { customSetCopies } from "#api/db/migrations/090-custom-set-copies";
import { customSetIcon } from "#api/db/migrations/091-custom-set-icon";
import { replayArchetypes } from "#api/db/migrations/092-replay-archetypes";
import { customSetKeywords } from "#api/db/migrations/093-custom-set-keywords";
import { matchAbandonCooldowns } from "#api/db/migrations/070-match-abandon-cooldowns";
import { deckFolder } from "#api/db/migrations/071-deck-folder";
import { communityDeckComments } from "#api/db/migrations/072-community-deck-comments";
import { personalMatchupIndex } from "#api/db/migrations/073-personal-matchup-index";

export const migrations: readonly Migration[] = [
  initialSchema,
  tournamentProgramColumns,
  tournamentRulesAndBanlist,
  tournamentParticipants,
  matchSeriesAndGames,
  phasesAndRounds,
  deadlineScheduler,
  botParticipants,
  topCut,
  tournamentEvents,
  gameDeckSnapshots,
  accountAvatar,
  accountAdmin,
  accountDisplayNameChange,
  deckCardArts,
  deckCoverCard,
  accountPreferences,
  emailDailyUsage,
  communityDecks,
  deckSleeve,
  deckEggSleeve,
  publicDeckHiddenStatus,
  accountAvatarCheckedAt,
  feedbackReports,
  savedDeckFormat,
  feedbackTriage,
  communityDeckReports,
  resetFeedbackBaseline,
  accountReplays,
  replaySharingHistory,
  feedbackReportReplays,
  magicLinkRequestLimits,
  connectionDrops,
  communityRoadmap,
  playtestGroup,
  publicDeckGuide,
  deckProviders,
  storyProgress,
  storyGuestProgress,
  communityDeckModeration,
  friendsSystem,
  deckHistory,
  deckCompositionMatchups,
  communityTournaments,
  tournamentSpectators,
  removeTournamentPresets,
  tournamentDiscordChannels,
  tournamentDiscordGuild,
  slimDeckMatchLedger,
  accountRoles,
  accountAvatarImage,
  tournamentRoundStartMode,
  publicReplayListing,
  tournamentTiebreakValues,
  replayMarkers,
  replayNotes,
  deckMatchupResults,
  optionalRankedRegion,
  competitiveArchetypes,
  tournamentBetaCards,
  replayFeaturedDeckIcons,
  feedbackForum,
  replayFrameLimit,
  feedbackReportReplayFiles,
  tournamentGameReplays,
  feedbackWithdrawnStatus,
  deckSideDeck,
  incidentEligibleDrops,
  voidOutageResults,
  matchAbandonCooldowns,
  deckFolder,
  communityDeckComments,
  personalMatchupIndex,
  privateSealed,
  privateSealedResults,
  sealedTournaments,
  publicProfileCustomization,
  feedbackReplayPlayback,
  rankedBestOf,
  rankedBestOfThreeRecord,
  replayNoteSegments,
  replayComments,
  rankedPairsHeartbeatIndex,
  rankedReportGame,
  accountReplaysMatchIndex,
  accountSanctions,
  customCards,
  retiredCustomCardNumbers,
  customImageReferencesIndex,
  customSetCopies,
  customSetIcon,
  replayArchetypes,
  customSetKeywords,
];
