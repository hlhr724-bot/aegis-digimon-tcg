# Ranked seasons

Ranked is practice-oriented matchmaking. A ranked result is one game (BO1) or a best-of-three series (BO3). Ratings describe Aegis play; tournament and physical-event results are separate sources and never change queue Elo.

## Configuration and rollout

`AEGIS_RANKED_ENABLED=true` enables the new queue and reserved-room admission. The default is disabled. `AEGIS_RANKED_FORMATS` no longer controls admission. Enable the flag consistently across all processes of a deployment. The client exposes season information at `/ranked`, linked from the play controls and profile.

Each season names its formats and its match lengths in code:

| Season ID | Formats                 | Match lengths |
| --------- | ----------------------- | ------------- |
| 1         | `standard`              | BO1           |
| 2         | `standard` and `pauper` | BO1 and BO3   |

- Formats live in `apps/api/src/ranked/getRankedSeasonFormats.ts`. A season with no configured formats keeps queue entry disabled until its formats are selected. No season after ID 2 has formats yet, so queue entry closes when season ID 3 starts on 2027-02-26 at 23:00 UTC unless formats are added.
- Match lengths live in `apps/api/src/ranked/getRankedSeasonBestOf.ts`. Every season from ID 2 offers BO1 and BO3.
- `/ranked/config` returns the formats and match lengths of the current season. The lobby loads it when it opens, when its tab becomes visible again and every five minutes, so an open lobby offers a new season's choices within five minutes.

The API selects authenticated accounts and saved decks, validates the frozen deck against its format and banlist, and reserves two seats in one room. Queue requests cannot provide arbitrary deck contents or account identities. Public ranked room joins cannot bypass reservations while the feature is enabled. Queue operations serialize through a PostgreSQL control row across processes.

Queues are scoped to deployment slot, format and match length, so a player who asked for a series never meets a player who asked for one game. A queue request names its match length in `bestOf`; without it the request is for one game. A value the current season does not offer returns 400 `ranked_invalid_queue`.

Search starts at a 100-point Elo difference, expands by 50 every 10 seconds, and stops at 400. The wait that counts is the longer of the two players' waits, so a player who waited long can meet a player who just arrived. Players prefer their own region for the first 30 seconds; a player with no region pairs at once. South America is the initial selector default; players can change it before searching. The region recorded for season statistics is frozen on first participation across formats.

The queue avoids repeat opponents. A player's last opponent is the opponent of the latest ranked match that player started, while that match had a heartbeat in the last 30 minutes. The queue pairs any other suitable player first, and pairs the two again only after one of them has waited 15 seconds. Migration 083 indexes `ranked_pairs(heartbeat_at)` for this check.

Waiting clients heartbeat every two seconds and expire after 30 seconds without a heartbeat. Seat reservations last 60 seconds; once both players have claimed seats, readiness has a separate 90-second allowance. Expired reservations requeue opponents still polling. Playing rooms heartbeat every 15 seconds; after two minutes without a heartbeat, maintenance voids the unresolved pair without inventing a result. In a series the heartbeat continues between games, until the series ends. A linked account cannot reserve another room while its room lease is active. The room lease expires after two minutes without renewal.

## Seasons, rating and clocks

Season 1 starts on 2026-11-06 at 23:00 UTC (20:00 in Brasília). Seasons last exactly 56 days, so season ID 2 starts on 2027-01-01 at 23:00 UTC. Before the first season starts, `/ranked/config` returns no formats, so the queue stays closed, and the season banner shows the start date and the days left until it opens.

The client labels season ID 1 as the Beta Season and numbers later seasons from one, so season ID 2 is shown as Season 1. Only the label changes: season IDs, Elo, counters and rewards work the same as in any other season. While the Beta Season is shown, the season banner explains that Elo and rewards are real, carry over, and that rules may change based on player feedback. `apps/web/src/ranked/isRankedBetaSeason.ts` owns the beta season ID.

Each account starts at 1000 Elo per format, with K=32 and scores 1, 0.5 and 0. A series changes Elo once, when it ends, with the weight of one game. BO1 and BO3 share one rating per format. Elo persists between seasons. Season counters start empty; existing historical results are not backfilled into Elo. Leaderboards share placement for equal ratings. Win rate is wins divided by all completed results, including draws. Players with fewer than ten results are provisional and have no placement.

A series counts as one win, loss or draw. The season standing also counts series results on their own (`bo3_wins`, `bo3_losses` and `bo3_draws` in `ranked_standings`, migration 080), and the lifetime record does the same in `player_stats`. In a season that offers both match lengths, the ranked page and the profile show the record split into BO1 and BO3 next to the total (`bestOfRecords`).

A result belongs to the season in effect when the server starts it. Closing a season waits for its running games. Result recording, match history, rating and seasonal counters commit together, once per result: once per room in BO1, and once per series in BO3. A surrender after start is a loss of that game. Unrecoverable server failures produce no rated result.

The round clock is 48 wall-clock minutes per game and continues through animations and reconnects. Each game of a series has its own round clock. At expiry the current turn is turn zero, followed by three additional turns. Overtime ends when those turns finish or six more minutes elapse. The room draws the game at the next safe input boundary after outstanding effects and decisions resolve. The server publishes remaining round time and records timeout draws in replays. Tournament clocks are unchanged.

Each player also has a match clock, which ranked rooms always turn on:

- It starts at 300 seconds. Each later turn adds 60 seconds to the turn owner and 30 seconds to the opponent, up to 300 seconds.
- Each play, digivolution, attack and effect decision adds 3 seconds, up to 60 seconds per player per turn.
- When a player's clock reaches zero, the server ends that player's turn with safe default answers. Three timeouts in a row by one player lose that game. The count returns to zero when that player finishes a turn of their own without a timeout.
- A player who does not act for 90 seconds loses the game at once.

[The API contract](API-CONTRACT.md) describes the match clock in full.

Tiers are Bronze below 1000, Silver from 1000, Gold from 1200, Platinum from 1400 and Diamond from 1600. Eligible peak rating is tracked starting with the tenth result. Each completed season grants one badge and profile frame per account, taking the highest eligible tier across formats. Grants are idempotent and permanent; one season reward can be equipped at a time from the Rewards tab.

## Best-of-three series

A series is one ranked result. It keeps one `ranked_pairs` row (`best_of` is 3, migration 079) and plays each game in its own room. When a game ends and the series goes on, the room opens the next room and moves the pair to it.

**Score**

- The first player with two game wins takes the series.
- A drawn game counts for nobody. A series ends after five games at most: the player with more wins takes it, and equal wins draw the series.

**Between games**

- Each player keeps the name and the deck of the first game. The next room ignores the join payload and seats each player by a token.
- The loser of a game chooses who goes first in the next one. After a drawn game, the player who went second chooses. The choice has 20 seconds; without one, the chooser goes first.
- Each player has 60 seconds to reach the next room. A player who misses that deadline loses the series, and the room then refuses every new player. When both miss it, the series is void.
- A player who reached the next room and then lost the connection can return until that deadline. When the deadline passes first, that player loses the series.

**Leaving**

- A surrender, or a third timeout in a row, loses only that game.
- Leaving the room loses the series. So does a disconnect that outlasts the reconnection window.
- A series is void, and changes no rating, when a player leaves the first game before acting, when neither player reaches the next game, or when the next room cannot be opened.

## Bug reports on ranked games

Only the player who lost a ranked result can report it. A report must arrive within 24 hours after the result, and each result can be reported once. A series is one result, so it takes one report. Draws cannot be reported. Each player can file five reports per season (`RANKED_REPORTS_PER_SEASON` in `packages/shared/src/ranked/rankedReportLimits.ts`); pending, confirmed and rejected reports all count. The season is the season of the reported result.

A report needs a description and the turn number shown in the replay when the bug happened. A report on a series also names the game with the bug; without that, the report is about the last game. Players file reports from the Reports tab at `/ranked`, which lists their reportable losses and their past reports.

Elo still changes as soon as the result is recorded. A report never holds points. When the report is filed, the API copies the match replay out of the match logs and keeps it with the report. Match logs are pruned after 12 hours, so a report filed later has no replay.

For a series, the API copies the replay of the game the report names. `ranked_pairs.match_log_ids` lists the match log of each game in order, and `ranked_game_reports.game` stores the game number (migration 084). When the list is missing, the report uses the last game's log. The list is saved in its own write just before the result, so a failed write leaves the series rated and without a list.

Judges and admins review pending reports in the same tab (see [account roles](ROLES.md)). Each pending report shows both players, the game number in a series, the turn, the description and a link that downloads the replay record. The judge either confirms or rejects the report:

- **Confirmed**: the result is voided for both players. The API subtracts exactly the Elo change that result applied to each player, as recorded when the result was saved. Later results are not recalculated. The result no longer counts toward season wins, losses, draws or matchup statistics. A voided series also leaves the best-of-three counters. The season peak is lowered only when the voided result set it; it falls back to the higher of the peak before that result and the current rating.
- **Rejected**: the result stands. There is no extra penalty.

Both players receive an in-app notification with the ruling. When a result is voided, the notification includes each player's Elo change. A ruling is idempotent: repeating it changes nothing, and a different ruling on a resolved report is refused. Rulings serialize through the ranked control row together with result recording.

A season is not finalized while any report on its results is pending. Reports on results from a finalized season are refused.

## Discord

Cosmetics do not require Discord. Optional role synchronization uses the linked Discord identity and a bot, with `AEGIS_DISCORD_BOT_TOKEN`, `AEGIS_RANKED_DISCORD_GUILD_ID`, and `AEGIS_RANKED_DISCORD_ROLES` (a JSON object mapping all five tier values to distinct role IDs). The bot needs Manage Roles, with its highest role above every configured reward role. Use dedicated Aegis roles: synchronization removes only configured roles and its previously applied role.

Roles reflect the latest finalized season, including removal when the account did not qualify. Opt-in is explicit, and opting out removes the managed role. A maintenance worker retries failures with exponential backoff, capped at one hour. The UI distinguishes pending and synchronized roles. Missing configuration leaves only Discord synchronization disabled.

## Matchups

Match facts use frozen deck contents, origin, format, region, time and classifier version. Tournament facts are captured per played human game without altering tournament counters or Elo. Bots and voided games are excluded. New match facts start unidentified with classifier version 0. Private decklists and identities are not returned by aggregate endpoints.

Aggregates require at least 30 distinct games and ten distinct participants before showing a win rate. Mirror matches count once toward the sample threshold; outcome percentages use player perspectives. Unidentified archetypes have no published win rate. Ranked and tournament origins are separately selectable.

### Archetype classification

The ranked maintenance sweep names the archetype of each match fact whose classifier version is below the current one, 100 facts per sweep. It reads the frozen main deck of both players: `match_deck_snapshots` for ranked games and the `tournament_games` seat snapshots for tournament games. Existing facts are classified by the same sweep after a deploy.

A deck takes the archetype name of the DigiLab decklist in `deck_provider_snapshots` that shares the most main-deck cards with it, counting each copy once. Equally close lists resolve to the first archetype name in code-unit order. Reference lists are cached for one hour.

A deck that shares fewer than 25 cards with every DigiLab list falls back in this order:

1. The bundled famous deck that shares the most cards, with the same 25-card minimum.
2. The name of its key Digimon: the level 6 or higher Digimon with the most copies, then the higher level, then the lower card ID. A deck without such a Digimon uses its most played Digimon.

Key Digimon names are a heuristic, so one deck family can split across several names. A fact stays unidentified only when its deck was not kept or holds no known Digimon.

The first time maintenance names an archetype, it saves that archetype's cover card and up to two card colours in `competitive_archetypes`. DigiLab archetypes use the provider's display card and colours, famous decks use their listed colours and key Digimon, and key Digimon names use that card. The meta endpoint returns them as `coverCardId` and `colors` so the client can show card art and deck colours.

Facts stay at classifier version 0 while no reference list exists, so a server without a provider collection classifies them once a collection is published. Classified facts keep their archetype when later collections change. Raise `ARCHETYPE_CLASSIFIER_VERSION` to reclassify every fact after a rule change.

Matchup statistics use only Aegis ranked and tournament results. DigiLab lists supply archetype names only.

### Card usage per archetype

`GET /ranked/meta/cards?season=<id>&format=<format>&archetype=<name>` returns the cards that players of one archetype use most. The community meta table shows them per archetype.

- The API takes the latest deck of each player who has a ranked result with that archetype in the season and format. Voided results are excluded.
- Usage is the share of those players whose deck holds the card, in the main deck or the egg deck. Copies are not counted.
- An archetype needs at least 10 players, and a card needs at least 3 of them. The answer holds at most 20 cards, most used first.
- Unidentified archetypes return no cards. An unknown season or a format the season does not offer returns 400 `ranked_invalid_filter`.

The limits live in `packages/shared/src/ranked/rankedCardUsageLimits.ts`.

### Equipped frames in matches

At room admission the API loads the authenticated account's equipped reward. It publishes the tier as `PlayerState.equippedRankedTier` under the player identity visibility tag. Both seated players see the equipped frame around each player's battlefield avatar; guests and accounts without an equipped reward remain unframed. Client join options cannot select a frame. The room keeps this identity through reconnection and rollback, and refreshes it when admitting the next game of a series. Spectator identity privacy also applies to the frame.

Diamond uses a slow Rainbow border animation and respects reduced motion.

## Player deck results

The player drawer reads `GET /ranked/players/:accountId/decks?season=<id>&format=<format>`.
It preserves the leaderboard's season and format and shows games, wins/losses/draws,
win rate, last use, and match history with opponent names and rating changes. History
expands in groups of ten. Small personal samples remain visible with an explicit
notice; community Meta sample thresholds do not apply to one player's decks.

The API groups `match_deck_snapshots` by sorted main-deck and egg-deck contents,
preserving duplicate counts and separating different compositions even when the
saved deck ID or name is the same. Only finished human Ranked games in the selected
season and format count. Voided games are excluded through `ranked_pairs.voided_at`.
Existing snapshots are reused without a schema change.

Deck statistics are public unless the player turns on `hideRankedDecks` in Settings. With that preference, the endpoint answers `403 ranked_decks_hidden` to every viewer except the owner, and the drawer explains that the player keeps ranked decks private. Rating, record and leaderboard placement stay public. Card arrays are returned only to the owning session or
when an active `public_decks` publication belonging to that player has the exact
same composition. Publishing another version of the saved deck does not expose its
historical versions. The drawer offers an inline card list when available and an
accurate unpublished-list message otherwise; it does not label every deck Private.
