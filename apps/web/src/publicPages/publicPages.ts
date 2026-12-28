import type { PublicPage } from "@/publicPages/PublicPage";
import { SCREEN_PATHS } from "@/routes";

export const publicPages: readonly PublicPage[] = [
  {
    path: SCREEN_PATHS.home,
    title: "Digimon TCG Simulator: Play Online Free | Aegis",
    heading: "Digimon TCG simulator",
    description:
      "Aegis is a free, fan-made Digimon TCG simulator. Play the Digimon Card Game online in your browser against players or bots. No download.",
  },
  {
    path: SCREEN_PATHS.lobby,
    title: "Play the Digimon TCG Online Against Players or Bots | Aegis",
    heading: "Play the Digimon TCG online",
    description:
      "Find a Digimon Card Game opponent, invite a friend to a private match, or practice against a bot. Aegis runs in your browser.",
  },
  {
    path: SCREEN_PATHS.watch,
    title: "Watch Live Digimon TCG Matches | Aegis",
    heading: "Watch live Digimon TCG matches",
    description: "See the Digimon Card Game matches being played on Aegis now and watch them in your browser.",
  },
  {
    path: "/replays/public",
    title: "Digimon TCG Match Replays | Aegis",
    heading: "Digimon TCG match replays",
    description: "Watch finished Digimon Card Game matches that players on Aegis chose to share.",
  },
  {
    path: SCREEN_PATHS.deck,
    title: "Digimon TCG Deck Builder | Aegis",
    heading: "Digimon TCG deck builder",
    description:
      "Build a Digimon Card Game deck in your browser. Filter the card pool, check deck legality, then play the deck online.",
  },
  {
    path: SCREEN_PATHS.collection,
    title: "Digimon TCG Card List and Search | Aegis",
    heading: "Digimon TCG card list",
    description: "Search Digimon Card Game cards by color, type, level and set, and read the full text of each card.",
  },
  {
    path: SCREEN_PATHS.booster,
    title: "Digimon TCG Booster Pack Opening Simulator | Aegis",
    heading: "Digimon TCG pack opening simulator",
    description: "Open free virtual Digimon Card Game booster packs in your browser and see which cards you pull.",
  },
  {
    path: SCREEN_PATHS.community,
    title: "Digimon TCG Decks Shared by Players | Aegis",
    heading: "Digimon TCG community decks",
    description:
      "Browse Digimon Card Game deck lists shared by players. Copy a deck, read its guide, or play it online.",
  },
  {
    path: `${SCREEN_PATHS.community}/meta`,
    title: "Digimon TCG Meta: Decks From Ranked Matches | Aegis",
    heading: "Digimon TCG meta",
    description:
      "See how Digimon Card Game decks perform in ranked matches on Aegis, with results by season and format.",
  },
  {
    path: SCREEN_PATHS.tournaments,
    title: "Digimon TCG Online Tournaments | Aegis",
    heading: "Digimon TCG online tournaments",
    description: "Join or host online Digimon Card Game tournaments run by players and stores on Aegis.",
  },
  {
    path: SCREEN_PATHS.ranked,
    title: "Digimon TCG Ranked Matches and Leaderboard | Aegis",
    heading: "Digimon TCG ranked matches",
    description: "Play ranked Digimon Card Game matches online and see the current season leaderboard on Aegis.",
  },
  {
    path: SCREEN_PATHS.learn,
    title: "Digimon TCG Tutorial: Learn by Playing | Aegis",
    heading: "Digimon TCG tutorial",
    description: "Learn the Digimon Card Game with short guided battles in your browser.",
  },
  {
    path: SCREEN_PATHS.roadmap,
    title: "Aegis Roadmap",
    heading: "Aegis roadmap",
    description: "See what is planned, in progress and released for the Aegis Digimon TCG simulator.",
  },
  {
    path: SCREEN_PATHS.releases,
    title: "Aegis Release Notes",
    heading: "What is new in Aegis",
    description: "Read what changed in each version of the Aegis Digimon TCG simulator.",
  },
  {
    path: SCREEN_PATHS.privacy,
    title: "Aegis Privacy Policy",
    heading: "Aegis privacy policy",
    description: "Read which data Aegis stores, why it stores it, and how to delete it.",
  },
];
